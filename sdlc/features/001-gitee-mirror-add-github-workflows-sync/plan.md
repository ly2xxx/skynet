<!-- sdlc stage=plan model=deepseek-v4.1-flash:cloud from=intent.md,spec.md@7cb73fc -->
## Approach
Add one workflow file that is valid YAML and also valid JSON, so the offline pytest suite can parse it with the standard library and assert the trigger, the single mirror step, the source/destination URLs, the secret expression, and the absence of a literal private key. Add a second phase of negative tests around the same loader to prove missing, empty, or invalid workflow files fail the contract, with no network or secret required.

## Coverage

| Done when (intent.md) | Spec behaviours | Phase |
| :-- | :-- | :-- |
| `.github/workflows/sync-to-gitee.yml` exists and is triggered on every push to `main`. | 1, 2 | Phase 1 |
| The workflow mirrors from `https://github.com/ly2xxx/skynet.git` to `git@gitee.com:victorlee2012vl/skynet.git` using `wearerequired/git-mirror-action@v1`. | 3, 4, 5 | Phase 1 |
| The workflow authenticates to Gitee with the `GITEE_SSH_KEY` secret and does not hard-code any credential. | 6, 7 | Phase 1 |
| Pytest tests exist that read the workflow file and assert its trigger, action, source and destination URLs, and secret usage, and they pass. | 1–8 | Phase 1, Phase 2 |
| The existing tests still pass. | 9 | Phase 2 (no pre-existing tests; final whole-suite verification) |

## Phase 1: Workflow and positive contract tests
<!-- phase: 1 -->
<!-- targets: .github/workflows/sync-to-gitee.yml, tests/test_sync_to_gitee.py -->
<!-- frozen: .github/workflows/sdlc.yml, .github/workflows/sdlc-phase.yml, README.md, sdlc/features/001-gitee-mirror-add-github-workflows-sync/intent.md, sdlc/features/001-gitee-mirror-add-github-workflows-sync/spec.md -->

**Goal:** A workflow file exists and the positive pytest contract tests prove it triggers only on `main`, uses exactly one `wearerequired/git-mirror-action@v1` step with the approved source, destination and secret, and contains no literal private key.

**Changes:**
- `.github/workflows/sync-to-gitee.yml`: create the file with exactly this JSON-compatible YAML content (valid YAML 1.2 and parsable by Python’s `json.loads`):
```json
{
  "name": "Sync main to Gitee",
  "on": {
    "push": {
      "branches": ["main"]
    }
  },
  "permissions": {
    "contents": "read"
  },
  "jobs": {
    "mirror": {
      "runs-on": "ubuntu-latest",
      "steps": [
        {
          "name": "Mirror main to Gitee",
          "uses": "wearerequired/git-mirror-action@v1",
          "env": {
            "SSH_PRIVATE_KEY": "${{ secrets.GITEE_SSH_KEY }}"
          },
          "with": {
            "source-repo": "https://github.com/ly2xxx/skynet.git",
            "destination-repo": "git@gitee.com:victorlee2012vl/skynet.git"
          }
        }
      ]
    }
  }
}
```
- `tests/test_sync_to_gitee.py`: create the pytest module with exactly these imports, constants, helper signatures and tests. Do not import `pytest` yet.
```python
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

WORKFLOW_PATH = (
    Path(__file__).resolve().parents[1]
    / ".github"
    / "workflows"
    / "sync-to-gitee.yml"
)
ACTION = "wearerequired/git-mirror-action@v1"
SOURCE_REPO = "https://github.com/ly2xxx/skynet.git"
DESTINATION_REPO = "git@gitee.com:victorlee2012vl/skynet.git"
SECRET_EXPRESSION = "${{ secrets.GITEE_SSH_KEY }}"


def _load_workflow(path: Path = WORKFLOW_PATH) -> dict[str, Any]:
    assert path.is_file(), f"missing workflow file: {path}"
    text = path.read_text(encoding="utf-8")
    assert text.strip(), f"workflow file is empty: {path}"
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        raise AssertionError(f"workflow is not valid YAML/JSON: {exc}") from exc
    assert isinstance(data, dict), "workflow must parse to a mapping"
    return data


def _all_strings(value: Any) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        result: list[str] = []
        for item in value.values():
            result.extend(_all_strings(item))
        return result
    if isinstance(value, list):
        result = []
        for item in value:
            result.extend(_all_strings(item))
        return result
    return []


def _mirror_steps(workflow: dict[str, Any]) -> list[dict[str, Any]]:
    steps: list[dict[str, Any]] = []
    jobs = workflow.get("jobs", {})
    assert isinstance(jobs, dict), "jobs must be a mapping"
    for job in jobs.values():
        assert isinstance(job, dict), "each job must be a mapping"
        job_steps = job.get("steps", [])
        assert isinstance(job_steps, list), "job steps must be a list"
        for step in job_steps:
            if isinstance(step, dict) and step.get("uses") == ACTION:
                steps.append(step)
    return steps


def test_workflow_file_is_valid_yaml() -> None:
    workflow = _load_workflow()
    assert workflow.get("name") == "Sync main to Gitee"


def test_workflow_triggers_only_on_push_to_main() -> None:
    workflow = _load_workflow()
    assert workflow["on"]["push"]["branches"] == ["main"]


def test_exactly_one_mirror_step() -> None:
    workflow = _load_workflow()
    assert len(_mirror_steps(workflow)) == 1


def test_mirror_step_contains_source_and_destination() -> None:
    workflow = _load_workflow()
    step = _mirror_steps(workflow)[0]
    values = _all_strings(step)
    assert SOURCE_REPO in values
    assert DESTINATION_REPO in values


def test_mirror_step_references_gitee_ssh_secret() -> None:
    workflow = _load_workflow()
    step = _mirror_steps(workflow)[0]
    values = _all_strings(step)
    assert SECRET_EXPRESSION in values


def test_workflow_has_no_literal_private_key() -> None:
    text = WORKFLOW_PATH.read_text(encoding="utf-8")
    assert "-----BEGIN" not in text
    assert "PRIVATE KEY" not in text
    for line in text.splitlines():
        if "GITEE_SSH_KEY" in line:
            assert SECRET_EXPRESSION in line
```

**Definition of done:**
- [ ] `tests/test_sync_to_gitee.py`, test `test_workflow_file_is_valid_yaml`: proves spec behaviour 1 by loading the real workflow path, asserting it exists, is non-empty, parses with `json.loads`, is a dictionary, and has `name == "Sync main to Gitee"`. No teardown needed.
- [ ] `tests/test_sync_to_gitee.py`, test `test_workflow_triggers_only_on_push_to_main`: proves spec behaviour 2 by asserting `workflow["on"]["push"]["branches"] == ["main"]`.
- [ ] `tests/test_sync_to_gitee.py`, test `test_exactly_one_mirror_step`: proves spec behaviour 3 by asserting `len(_mirror_steps(workflow)) == 1`.
- [ ] `tests/test_sync_to_gitee.py`, test `test_mirror_step_contains_source_and_destination`: proves spec behaviours 4 and 5 by asserting both approved URLs are among the string values recursively contained in the single mirror step.
- [ ] `tests/test_sync_to_gitee.py`, test `test_mirror_step_references_gitee_ssh_secret`: proves spec behaviour 6 by asserting `${{ secrets.GITEE_SSH_KEY }}` is among the string values recursively contained in the single mirror step. This deliberately does not assert an input key name.
- [ ] `tests/test_sync_to_gitee.py`, test `test_workflow_has_no_literal_private_key`: proves spec behaviour 7 by asserting the workflow text contains neither `-----BEGIN` nor `PRIVATE KEY`, and every line containing `GITEE_SSH_KEY` contains the exact secret expression.
- [ ] Any other observable check: `python -m pytest tests/test_sync_to_gitee.py -v` exits 0 with all six positive tests passing.

**Verify:**
```bash
python -m pytest tests/test_sync_to_gitee.py -v
```

**Attempt budget:** 3 failed attempts, then stop and revise this plan instead of retrying.

## Phase 2: Failure-mode tests for the workflow contract
<!-- phase: 2 -->
<!-- targets: tests/test_sync_to_gitee.py -->
<!-- frozen: .github/workflows/sync-to-gitee.yml, .github/workflows/sdlc.yml, .github/workflows/sdlc-phase.yml, README.md, sdlc/features/001-gitee-mirror-add-github-workflows-sync/intent.md, sdlc/features/001-gitee-mirror-add-github-workflows-sync/spec.md -->

**Goal:** The same pytest suite now fails the workflow contract for missing, empty, or invalid workflow files, while still passing for the real workflow file with `GITEE_SSH_KEY` unset.

**Changes:**
- `tests/test_sync_to_gitee.py`: add `import pytest` after `from typing import Any`. Append exactly these three tests. `tmp_path` is a pytest fixture and cleans itself up; no explicit teardown is needed.
```python
def test_load_workflow_rejects_missing_file(tmp_path: Path) -> None:
    with pytest.raises(AssertionError):
        _load_workflow(tmp_path / "missing.yml")


def test_load_workflow_rejects_empty_file(tmp_path: Path) -> None:
    path = tmp_path / "empty.yml"
    path.write_text("", encoding="utf-8")
    with pytest.raises(AssertionError):
        _load_workflow(path)


def test_load_workflow_rejects_invalid_yaml(tmp_path: Path) -> None:
    path = tmp_path / "invalid.yml"
    path.write_text("{ invalid", encoding="utf-8")
    with pytest.raises(AssertionError):
        _load_workflow(path)
```

**Definition of done:**
- [ ] `tests/test_sync_to_gitee.py`, test `test_load_workflow_rejects_missing_file`: proves spec behaviour 8 for an absent file by calling `_load_workflow(tmp_path / "missing.yml")` and asserting `AssertionError`. The existing positive tests already call `_load_workflow()` on the real path, so an absent real file also fails the suite.
- [ ] `tests/test_sync_to_gitee.py`, test `test_load_workflow_rejects_empty_file`: proves spec behaviour 8 for an empty file by writing `""` to a `tmp_path` file and asserting `_load_workflow(path)` raises `AssertionError`.
- [ ] `tests/test_sync_to_gitee.py`, test `test_load_workflow_rejects_invalid_yaml`: proves spec behaviour 8 for invalid YAML/JSON by writing `"{ invalid"` and asserting `_load_workflow(path)` raises `AssertionError`.
- [ ] Any other observable check: `env -u GITEE_SSH_KEY python -m pytest tests/test_sync_to_gitee.py -v` exits 0, proving spec behaviour 9 needs neither the Gitee secret nor network access. No existing tests are present; the final pipeline’s whole-suite `python -m pytest -q` verifies the repository has no other tests to break.

**Verify:**
```bash
env -u GITEE_SSH_KEY python -m pytest tests/test_sync_to_gitee.py -v
```

**Attempt budget:** 3 failed attempts, then stop and revise this plan instead of retrying.

## Risks
- The workflow is JSON-compatible YAML, not block YAML. It is valid YAML 1.2, but a future reviewer or tool may expect block-style YAML. Phase 1 tests catch the current contract; if block YAML becomes required, the tests will fail until the parser approach is revisited.
- The action’s input key names and SSH authentication mechanism are not shown in the provided files. The plan assumes `with.source-repo`, `with.destination-repo`, and step `env.SSH_PRIVATE_KEY`. Phase 1 tests assert the values semantically, not the key names, so a wrong key name would only fail when GitHub Actions actually runs the action.
- A literal private key added without `-----BEGIN` or `PRIVATE KEY` would not be caught by the Phase 1 credential test. The test does catch a normal PEM/OpenSSH private-key block and any `GITEE_SSH_KEY` line that is not the approved secret expression.
- The tests parse with `json.loads`; a later valid block-YAML workflow would fail even if semantically correct. Phase 1 and Phase 2 tests would catch that drift.

## Open questions
- The Gitee repository and `GITEE_SSH_KEY` secret are assumed to be provisioned outside this change, as stated in the spec.
- The action’s documented inputs are assumed to be `source-repo` and `destination-repo`, with the SSH key supplied as step environment variable `SSH_PRIVATE_KEY`. If the action requires different names, only the workflow file needs changing; the tests intentionally assert values, not key names.
- The workflow is emitted as JSON-compatible YAML so the offline suite can parse it with the standard library. If the repository later requires block-style YAML, add PyYAML to the dependency file and replace `_load_workflow`’s `json.loads` call with `yaml.safe_load`.
- No existing pytest suite was visible, so the new tests live in `tests/test_sync_to_gitee.py`. If a pre-existing suite appears, the final whole-suite run covers the “existing tests still pass” requirement.

## Hand back
When every phase is built and its Verify block passes:
1. Create `sdlc/features/001-gitee-mirror-add-github-workflows-sync/build-log.md` with one section per phase, in order. Head each
   one `## Phase <n>: <title>`, then list the files changed, the Verify command
   you ran and its result, and any deviation from this plan (or "none").
2. Commit it and push it to `feature/001-gitee-mirror-add-github-workflows-sync`.

Commit only this plan's targets and `build-log.md`. Leave every other file alone,
including other features' documents under `sdlc/features/`, even for formatting;
verification fails on any file outside the targets.

The pipeline waits for this file. Once it has a section for every phase, it
verifies the whole branch and opens the pull request.

