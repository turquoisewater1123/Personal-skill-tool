---
name: python-environment-governance
description: Use when creating, auditing, standardizing, pinning, or changing Python project environments, interpreter versions, dependency manifests, Conda, venv, uv, pyenv, requirements files, or environment.yml files.
---

# Python Environment Governance

## Core Principle

Inspect first, recommend second, modify only after explicit approval. Match the environment strategy to the project's real tooling instead of forcing one tool across every Python project.

## Mandatory Approval Gates

### Proposal gate

Before creating, editing, or deleting any environment file, report:

```text
Current environment:
Project type:
Recommended primary entrypoint:
Python version strategy:
Dependency version strategy:
Compatibility entrypoint:
Files to create/modify/delete:
Verification:
Risks and alternatives:
Actions requiring approval:
```

Wait for explicit user approval before changing files.

### Execution gate

File approval does not authorize environment mutation. Explain purpose, necessity, alternatives, risk, network/model/file/permission requirements, then obtain separate approval before:

- Creating, deleting, rebuilding, or pruning Conda/venv environments.
- Running `pip install`, `conda install/update`, `uv sync`, or equivalent commands.
- Downloading packages, querying registries, or upgrading pip.
- Changing global Python, pip, Conda, shell, or channel configuration.
- Removing an existing lockfile or environment.

## Read-Only Audit

1. Check repository status and preserve user changes.
2. Read README, CI, Docker, `pyproject.toml`, lockfiles, `environment.yml`, requirements files, `.python-version`, and relevant tool configuration.
3. Identify the active interpreter source: named Conda environment, venv, uv, pyenv, or system Python. Distinguish a venv built from Miniconda's base interpreter from a named Conda environment.
4. Cross-check source imports, declared direct dependencies, installed environment metadata, and documentation.
5. Identify missing declarations, duplicate version sources, contradictions, unpinned versions, and stale paths.
6. Classify project shape and binary dependency complexity.
7. Present 2–3 viable approaches when the choice is not obvious; recommend one and stop at the proposal gate.

Do not treat an existing local environment as permission to mutate it.

## Strategy Selection

### Prefer Conda as the primary entrypoint

Recommend Conda when the project already uses a named Conda environment or depends on CV, OCR, ML, GIS, CUDA, ONNX, scientific computing, or complex native libraries.

Preferred contract:

- `environment.yml` owns the environment name, Python minor version, channels, and environment-level tools.
- `requirements.txt` owns exact pip package versions when pip compatibility is required.
- `environment.yml` reuses `requirements.txt` through a pip section instead of duplicating package versions.
- venv + pip remains an optional compatibility path for users without Conda.

### Prefer venv/pip or the existing package manager

Recommend venv/pip, uv, Poetry, PDM, or the current lockfile when the project is a lightweight service, script, Python library, or Docker-first application without complex native dependencies.

Do not introduce Conda solely for visual consistency across repositories.

### Keep the current strategy

Keep an existing reproducible uv, Poetry, PDM, Nix, Docker, or CI-managed setup when it already provides one authoritative Python version and dependency lock.

## Version Policy

- Pin Python to a minor line such as `3.12` by default. Pin a patch such as `3.12.13` only when a known patch-level behavior, compliance rule, or deployment image requires it.
- Derive package versions from a working environment, an existing lockfile, or an approved registry check. Never invent versions or assume latest is compatible.
- Use one authoritative source for each value. Avoid maintaining the same pip package version in both `environment.yml` and `requirements.txt`.
- Exact pins favor repeatability but may reduce cross-platform solvability. Explain this trade-off before selecting exact pins.
- A requirements file cannot install or enforce the Python interpreter. Document the required interpreter for pip/venv users.

## Conda + pip Contract

Use this shape only after approval:

```yaml
name: project-environment

channels:
  - conda-forge

dependencies:
  - python=3.12
  - pip
  - pip:
      - -r requirements.txt
```

Keep the requirements file beside `environment.yml` so relative resolution is explicit. If the project's Conda version or platform does not support the intended relative requirements behavior, report it and offer direct pip entries or a documented two-step install instead of guessing.

## Verification

Choose read-only checks before any environment creation:

- Parse YAML with an already-installed parser; do not install a parser merely for validation.
- Compare declared versions with `importlib.metadata` or the active package manager.
- Run `python -m pip check` for the existing environment.
- Verify README commands, paths, environment names, and platform-specific activation commands.
- Run the repository's formatting or config checks when available.
- Report commands, sample scope, pass/fail counts, and anything not exercised.

Never claim a new environment is reproducible unless it was actually created and minimally exercised with separate approval.

## Common Mistakes

- Assuming every interpreter under `~/miniconda3` is a named Conda environment.
- Treating `.python-version` as enforcement for standard venv.
- Adding Conda to a lightweight project without a native-dependency reason.
- Duplicating exact package versions across multiple manifests.
- Freezing every transitive package without deciding whether the file is a direct-dependency manifest or a full lock.
- Running install or update commands after approval to edit files only.
- Deleting a working environment before the replacement has been verified.
