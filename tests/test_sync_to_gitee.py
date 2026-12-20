from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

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
