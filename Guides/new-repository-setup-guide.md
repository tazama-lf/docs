<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- Last reviewed: 2026-06-22 -->

# New Repository Setup Guide

This guide describes how to set up a new repository in the `tazama-lf` organization with the correct branch structure, branch protection rules, and team access before any code is merged. Do not rely on organization defaults - configure all settings explicitly.

> **NOTE:** This guide applies to the `tazama-lf` organization only. The `frmscoe` organization hosts rule processors exclusively. A new rule-processor repository follows its own process and should be created by cloning an existing rule-processor repository rather than by following this guide.

## Table of Contents

- [1. Overview](#1-overview)
- [2. Create the Repository](#2-create-the-repository)
- [3. Establish the Repository Baseline](#3-establish-the-repository-baseline)
- [4. Create the Main Branch](#4-create-the-main-branch)
- [5. Apply Branch Protection](#5-apply-branch-protection)
- [6. Assign Team Access](#6-assign-team-access)
- [7. Integrate with the Workflows Repository](#7-integrate-with-the-workflows-repository)
- [8. Verify](#8-verify)
- [9. Team Membership Reference](#9-team-membership-reference)
- [10. Scripts Reference](#10-scripts-reference)
- [11. Notes](#11-notes)

## 1. Overview

Every new repository must have the correct branch structure, branch protection rules, and team access assigned before any code is merged. All access is managed through teams - never add individual collaborators directly.

## 2. Create the Repository

Create the repository through the GitHub UI or API. Set:

- **Visibility:** Private (default for all active repositories).
- **Initialize with README:** Yes (required to create the default branch immediately).

> **NOTE:** The GitHub UI provides no option to choose the default branch at creation time. New `tazama-lf` repositories are created with `dev` as the default branch automatically, because the organization's default branch name is set to `dev`.

> **IMPORTANT:** Do not add collaborators individually. Manage all access through teams (see [6. Assign Team Access](#6-assign-team-access)).

## 3. Establish the Repository Baseline

Before any protection is applied, seed the repository with its baseline files. This is the one point in the process where `dev` is still writable directly, so the baseline is committed straight to `dev`. Creating `main` and applying branch protection only after the baseline exists ensures `main` is cut with `.github/CODEOWNERS` already present - otherwise "Require review from code owner" on `main` would be inert.

The canonical baseline files live in [`../templates/`](../templates) (see the [templates README](../templates/README.md) for the full list and per-file purpose).

1. Clone the new repository and check out `dev`:

```bash
git clone https://github.com/tazama-lf/<repo>.git
cd <repo>
git checkout dev
```

2. Copy the baseline files into the repository:
   - **Every repository:** all files from `templates/common/` (including `.github/CODEOWNERS`, which routes reviews to the code-owner teams).
   - **Service repositories** (build a Docker image / deployable workload): also copy `templates/service/`.
   - **Library repositories** (publish an npm package): also copy `templates/library/`.

3. Replace every `<placeholder>` (for example `<repo>`, `<port>`, `<description>`) with the real values, then install dependencies so Husky is set up:

```bash
npm install
```

4. Commit the baseline with a DCO sign-off and push to `dev`:

```bash
git add .
git commit -s -m "build: establish repository baseline"
git push origin dev
```

The `.github/CODEOWNERS` file content is:

```text
* @tazama-lf/core-codeowners @tazama-lf/community-codeowners
```

> **NOTE:** Do not seed anything under `.github/workflows/` or a root `.codacy.yml`. Those are delivered automatically when the repository is registered with the workflows repository (see [7. Integrate with the Workflows Repository](#7-integrate-with-the-workflows-repository)).

## 4. Create the Main Branch

With the baseline committed to `dev`, create the `main` branch from `dev` so it inherits the baseline (including `CODEOWNERS`) and is available for protected releases:

```bash
git checkout dev
git checkout -b main
git push origin main
```

Alternatively, use the GitHub UI: open the branch selector, type `main`, then select "Create branch main from dev".

## 5. Apply Branch Protection

Before applying classic protection, add the repository to the organization `dev` ruleset ("dev - PR review with codeowner bypass"). The ruleset carries the `dev` pull request review rule and lets the `core-codeowners` team bypass it through a pull request. The ruleset targets an explicit repository list, so a new repository is not covered until it is added. Fetch the ruleset, append the repository name to `conditions.repository_name.include`, and `PUT` the ruleset back with its other fields unchanged:

```bash
gh api orgs/tazama-lf/rulesets --jq '.[] | "\(.id) \(.name)"'      # find the ruleset id
gh api orgs/tazama-lf/rulesets/<id> --jq '{name, target, enforcement, bypass_actors, conditions, rules}' > ruleset-put.json
# edit ruleset-put.json: append "<repo>" to conditions.repository_name.include
gh api -X PUT orgs/tazama-lf/rulesets/<id> --input ruleset-put.json
gh api repos/tazama-lf/<repo>/rules/branches/dev                    # confirm the pull_request rule now applies
```

Then apply branch protection using the single-repository script bundled with this repository, [`scripts/apply-branch-protection.js`](../scripts/apply-branch-protection.js), or configure the rules manually through the GitHub UI. The script targets the `tazama-lf` organization by default (override with `--org`), creates the `dev` and `main` branches if they are missing, preserves existing required status checks, and re-enables required signed commits after each update. Where the `dev` ruleset already requires reviews on `dev`, the script adds no classic review rule to `dev`.

The scripts live in the `tazama-lf/docs` repository, not in the new repository. Run the commands in this section and in [6. Assign Team Access](#6-assign-team-access) from the root of your local `tazama-lf/docs` clone:

```bash
cd <path-to>/docs
```

Run a dry-run first (the default), review the planned changes, then apply:

```bash
# Dry-run (default) - reports what would change, makes no changes
node scripts/apply-branch-protection.js --repo=<repo> --token=<token>

# Apply, and set the push-restriction team in the same run
node scripts/apply-branch-protection.js --repo=<repo> --token=<token> --apply \
  --push-teams=core-codeowners
```

The required settings for each branch are below.

### 5.1. Main Branch

| Setting | Value |
|---------|-------|
| Required approving reviews | **2** |
| Dismiss stale reviews on new push | Yes |
| Require review from code owner | Yes |
| Require approval of most recent push | Yes |
| Require conversation resolution | Yes |
| Require signed commits | Yes |
| Enforce for admins | Yes |
| Lock branch (read-only) | **Yes** |
| Allow force push | No |
| Allow deletions | No |
| Restrict who can push | Yes - the `core-codeowners` team only |

### 5.2. Dev Branch

Same as `main`, except:

| Setting | Value |
|---------|-------|
| Required approving reviews | **1**, enforced by the organization `dev` ruleset rather than classic protection |
| Lock branch (read-only) | No |

### 5.3. Paysys-Contributed Repositories

Repositories contributed by PaySysLabs (for example `rule-studio`, `connection-studio`, `configuration-studio`, `mojaloop-subscriber`, `mojaloop-ppa`) carry one deviation: the user `ahmad-paysys` is added to the `dev` push restriction alongside the `core-codeowners` team. The `main` push restriction is unchanged.

`--push-users` sets the user list on both branches, so do not use it for this exception. Apply the standard protection first, then add the user to `dev` only. The endpoint expects a bare JSON array as the request body:

```bash
echo '["ahmad-paysys"]' | gh api -X POST repos/tazama-lf/<repo>/branches/dev/protection/restrictions/users --input -
```

> **WARNING:** The `main` branch is locked (read-only) by default. A locked branch blocks all pushes, including pull request merges into `main`. To promote a release from `dev` to `main`, temporarily unlock `main` (Settings -> Branches), merge, then re-lock it.

> **WARNING:** GitHub silently resets "Require signed commits" when branch protection is updated through the API. Always re-apply it with `POST /repos/tazama-lf/<repo>/branches/<branch>/protection/required_signatures` after any `PUT` to the protection endpoint. The `scripts/apply-branch-protection.js` script already does this automatically.

> **NOTE:** By default `scripts/apply-branch-protection.js` preserves any existing push restrictions. Pass `--push-teams=core-codeowners` to set the push-restriction team; the team needs write access to the repository first (see [6. Assign Team Access](#6-assign-team-access)). Any branch left without restrictions is flagged in the output for manual follow-up.

## 6. Assign Team Access

Every new repository must be added to the following teams. Use the single-repository script bundled with this repository, [`scripts/assign-team-access.js`](../scripts/assign-team-access.js), or configure access through the GitHub UI (repository Settings -> Collaborators and teams). The script targets the `tazama-lf` organization by default (override with `--org`) and applies the team template below; the template is authoritative, so a team whose current permission differs is reported and corrected.

Run the script from the root of your local `tazama-lf/docs` clone, as in section 5. Run a dry-run first (the default), review the planned changes, then apply:

```bash
# Dry-run (default) - reports what would change, makes no changes
node scripts/assign-team-access.js --repo=<repo> --token=<token>

# Apply the team template
node scripts/assign-team-access.js --repo=<repo> --token=<token> --apply
```

| Team | Permission | Purpose |
|------|------------|---------|
| `contributors` | Write | Contributors, including system integrators |
| `staff` | Write | Tazama / Linux Foundation staff |
| `core-codeowners` | Maintain | Tazama staff code owners - can manage repository settings |
| `community-codeowners` | Write | Community code owners - can review and approve pull requests |
| `triagers` | Triage | Issue and pull request triage |
| `bots` | Write | CI bot and service accounts - required because the organization default permission is read |

The `security` team (Read) is added automatically when a repository is created.

> **IMPORTANT:** Do not add individuals directly as repository collaborators. Add them to the appropriate team instead.

## 7. Integrate with the Workflows Repository

A new repository receives no CI/CD automation until it is registered with the canonical workflows repository, [`tazama-lf/workflows`](https://github.com/tazama-lf/workflows) - the single source of truth for CI/CD across all active Tazama repositories. Workflow files are distributed automatically by `sync-workflows.yml` whenever changes merge to `dev` in that repository.

### 7.1. Classify the Repository

The repository class controls which workflow files it receives. Identify which applies:

- **Docker-building service repo** - receives all common workflows, including the Docker build workflows (`dockerhub-image-build.yml`, `dockerhub-image-build-rc.yml`).
- **Service or library repo that does not build a Docker image** - add it to `SPECIFIC_REPOS` so it receives every common workflow except the Docker build workflows.
- **Library repo that publishes an npm package** - additionally add it to `PUBLISH_REPOS` so it receives `publish.yml` and `version-check.yml`, and register its downstream consumers in [`library-consumers.json`](https://github.com/tazama-lf/workflows/blob/dev/library-consumers.json).
- **Rule repo** - out of scope for this guide; rule repos use caller stubs (`RULE_REPOS`) and follow the rule-processor process.

### 7.2. Register the Repository in the Sync List

In `tazama-lf/workflows`, add the repository name to the `REPOS` list in `sync-workflows.yml`, plus any class-specific list from [7.1. Classify the Repository](#71-classify-the-repository) (`SPECIFIC_REPOS`, `PUBLISH_REPOS`). Make the change on `dev` through a pull request.

```yaml
env:
  REPOS: |
    ...
    <repo>            # add the new repository here
  SPECIFIC_REPOS: |   # add here ONLY if the repo does not build a Docker image
    ...
    <repo>
```

> **IMPORTANT:** All workflow changes go to `tazama-lf/workflows` first, on `dev`. Never edit a consumer repository's synced workflow files directly - the next sync overwrites them.

### 7.3. Trigger and Verify the First Sync

The sync runs automatically when the pull request merges to `dev` in `tazama-lf/workflows`, or can be run on demand from the Actions tab using "Run workflow". The sync does not write the workflow files to the new repository directly. Instead, the sync opens two pull requests in the new repository:

- `sync-workflows-update` -> `dev`
- `sync-workflows-update-main` -> `main`

Review and merge both pull requests. The `main` branch is locked, so temporarily unlock `main` to merge its sync pull request, then re-lock `main` (see the `main` branch warning in [5. Apply Branch Protection](#5-apply-branch-protection)).

After both pull requests are merged, confirm in the new repository:

- [ ] A `.github/workflows/` folder is populated with the common workflows.
- [ ] Shared tooling configuration from `config-templates/` has landed where applicable.
- [ ] The expected CI checks appear on the next pull request.

## 8. Verify

After setup, confirm the following in the GitHub UI:

- [ ] `main` and `dev` branches exist.
- [ ] Branch protection rules are applied to both (Settings -> Branches).
- [ ] "Require signed commits" shows as enabled on both branches.
- [ ] `main` shows as Locked (read-only) under Settings -> Branches.
- [ ] Push restrictions show the `core-codeowners` team under "Restrict who can push".
- [ ] Teams are listed under Settings -> Collaborators and teams with the correct permission levels.
- [ ] `.github/CODEOWNERS` exists on both `dev` and `main`.
- [ ] The baseline files from `templates/common/` (and `templates/service/` or `templates/library/` as applicable) are present on `dev`.

## 9. Team Membership Reference

To grant a new person write access to all repositories, add them to the appropriate team. This applies the access across all active repositories without any per-repository changes.

| Action | How |
|--------|-----|
| Onboard a new system integrator / partner contributor | Add to `tazama-lf/contributors` team |
| Onboard a new staff member | Add to `tazama-lf/staff` team |
| Offboard someone | Remove from all teams in the organization |
| Grant code owner rights | Add to `tazama-lf/core-codeowners` or `tazama-lf/community-codeowners` |

## 10. Scripts Reference

### 10.1. Repository Setup Scripts

This repository bundles single-repository setup scripts in the [`scripts`](../scripts) folder.

| Script | Purpose |
|--------|---------|
| `scripts/apply-branch-protection.js` | Apply the standardized branch protection template to the `dev` and `main` branches of a single repository, parameterised by `--repo`. Supports `--apply` (default is dry-run), `--org`, `--push-teams`, and `--push-users`. Referenced in [5. Apply Branch Protection](#5-apply-branch-protection). |
| `scripts/assign-team-access.js` | Apply the standardized six-team access template to a single repository, parameterised by `--repo`. Supports `--apply` (default is dry-run) and `--org`. Referenced in [6. Assign Team Access](#6-assign-team-access). |

### 10.2. Organization-Wide Administration Scripts

The following batch scripts operate across all active repositories at once and are maintained separately from this repository. They read the active-repository set from `release-repo-list.json`.

| Script | Purpose |
|--------|---------|
| `branch-protection-rules.js` | Audit the `dev` and `main` branch protection of all active repositories and write the results to a CSV file |
| `apply-branch-protection.js` | Apply standardized branch protection to all active repositories (preserves existing push restrictions and status checks) |
| `assign-team-repo-access.js` | Assign a permission level to a team across all active repositories |
| `add-to-contributors.js` | Bulk-add members of source teams to a target team |
| `audit-org-members.js` | Enumerate all organization members, teams, and public profile data |

> **TIP:** All scripts support `--dry-run` (default) and `--apply`. Always run a dry-run first and review the output before applying.

## 11. Notes

- The `tazama-lf` organization's `default_repository_permission` is **read** (verified 2026-12-14). Team assignments are the sole source of write access - do not skip [6. Assign Team Access](#6-assign-team-access).
- Never use `git push --force` on `main` or `dev`. Push restrictions and branch protection block it, but it should not be attempted.
- Bot and service-account tokens used in CI must be members of the `bots` team to have write access, because the organization default permission is read.
