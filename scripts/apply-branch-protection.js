#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
'use strict';

/**
 * apply-branch-protection.js
 *
 * Applies the standardized tazama-lf branch protection template to the `dev`
 * and `main` branches of a SINGLE repository.
 *
 * This is the single-repository version used during new-repository setup
 * (see Guides/new-repository-setup-guide.md). It takes a `--repo` argument and
 * does not require an audit file. The organization defaults to `tazama-lf`.
 *
 * Branch rules:
 *   main:          2 required approving reviews; locked (read-only)
 *   dev:           1 required approving review
 *
 * All branches:
 *   require_code_owner_reviews:       true
 *   dismiss_stale_reviews:            true
 *   require_last_push_approval:       true
 *   enforce_admins:                   true
 *   required_conversation_resolution: true
 *   required_signatures:              true
 *   allow_force_pushes:               false
 *   allow_deletions:                  false
 *   required_linear_history:          false
 *   block_creations:                  false
 *
 * `dev` and `main` are created from the repository's default branch if missing.
 * Where a ruleset already requires reviews on `dev`, no classic review rule is added.
 * Existing required status checks are preserved. `--push-users` and `--push-teams`
 * each replace only their own push restriction list; everything else is preserved.
 *
 * Usage:
 *   node apply-branch-protection.js --repo=<name>                       # dry-run (default)
 *   node apply-branch-protection.js --repo=<name> --apply               # apply changes
 *   node apply-branch-protection.js --repo=<name> --apply \
 *        --push-teams=core-codeowners
 *   node apply-branch-protection.js --repo=<name> --org=tazama-lf --token=<token>
 *
 * Token:
 *   Pass --token=<token> or set GITHUB_TOKEN / GH_TOKEN.
 *   Scopes - classic PAT: repo (full); fine-grained: Administration (write), Contents (read).
 */

const https = require('https');
const fs    = require('fs');

// ── CLI args ──────────────────────────────────────────────────────────────────

const argv = Object.fromEntries(
  process.argv.slice(2)
    .filter(a => a.startsWith('--'))
    .map(a => {
      const eq = a.indexOf('=');
      return eq === -1 ? [a.slice(2), true] : [a.slice(2, eq), a.slice(eq + 1)];
    })
);

const TOKEN      = argv.token || process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
const ORG        = argv.org || 'tazama-lf';
const REPO       = argv.repo;
const DRY_RUN    = !argv.apply;
const OUTPUT     = argv.output || null;
const names = flag => argv[flag] === undefined ? null : String(argv[flag] === true ? '' : argv[flag]).split(',').map(n => n.trim()).filter(Boolean);
const PUSH_USERS = names('push-users');
const PUSH_TEAMS = names('push-teams');

if (!TOKEN) {
  console.error('Error: No GitHub token. Pass --token=<token> or set GITHUB_TOKEN.');
  process.exit(1);
}
if (!REPO) {
  console.error('Error: --repo=<name> is required.');
  process.exit(1);
}

for (const [flag, list] of [['push-users', PUSH_USERS], ['push-teams', PUSH_TEAMS]]) {
  if (list && !list.length) {
    console.error(`Error: --${flag} needs at least one name.`);
    process.exit(1);
  }
}

console.log(`Mode:   ${DRY_RUN ? 'DRY RUN  (pass --apply to make changes)' : 'APPLY'}`);
console.log(`Target: ${ORG}/${REPO}`);
if (PUSH_USERS) console.log(`Push restriction users: ${PUSH_USERS.join(', ')}`);
if (PUSH_TEAMS) console.log(`Push restriction teams: ${PUSH_TEAMS.join(', ')}`);
console.log();

// ── Template builder ──────────────────────────────────────────────────────────

// Classic reviews already on the branch, in PUT format; null if none.
function existingReviews(existing) {
  const pr = existing?.required_pull_request_reviews;
  if (!pr) return null;
  const actors = a => ({
    users: (a?.users || []).map(u => u.login),
    teams: (a?.teams || []).map(t => t.slug),
    apps:  (a?.apps  || []).map(x => x.slug),
  });
  return {
    dismissal_restrictions:          actors(pr.dismissal_restrictions),
    dismiss_stale_reviews:           pr.dismiss_stale_reviews ?? false,
    require_code_owner_reviews:      pr.require_code_owner_reviews ?? false,
    required_approving_review_count: pr.required_approving_review_count ?? 1,
    require_last_push_approval:      pr.require_last_push_approval ?? false,
    bypass_pull_request_allowances:  actors(pr.bypass_pull_request_allowances),
  };
}

/**
 * Build a branch protection PUT body for the given branch.
 * @param {string} branch - 'main' or 'dev'
 * @param {object|null} existing - GET /branches/{branch}/protection response body, or null
 * @param {boolean} ruled - a ruleset already requires reviews on the branch
 * @returns {object} PUT body
 */
function buildProtectionBody(branch, existing, ruled) {
  const isMain = branch === 'main';

  // Status checks: preserve existing; null if none.
  let requiredStatusChecks = null;
  if (existing && existing.required_status_checks) {
    const sc = existing.required_status_checks;
    let checks = null;
    if (sc.checks && sc.checks.length > 0) {
      checks = sc.checks.map(c => ({ context: c.context, app_id: c.app_id ?? -1 }));
    } else if (sc.contexts && sc.contexts.length > 0) {
      checks = sc.contexts.map(c => ({ context: c, app_id: -1 }));
    }
    if (checks) requiredStatusChecks = { strict: true, checks };
  }

  // Push restrictions:
  //   - --push-users / --push-teams each replace only their own list
  //   - everything else is preserved; null if none
  let restrictions = null;
  if (PUSH_USERS || PUSH_TEAMS || existing?.restrictions) {
    const cur = existing?.restrictions;
    restrictions = {
      users: PUSH_USERS || (cur?.users || []).map(u => u.login),
      teams: PUSH_TEAMS || (cur?.teams || []).map(t => t.slug),
      apps:  (cur?.apps || []).map(a => a.slug),
    };
  }

  return {
    required_status_checks: requiredStatusChecks,
    enforce_admins: true,
    required_pull_request_reviews: ruled ? existingReviews(existing) : {
      dismissal_restrictions:          { users: [], teams: [], apps: [] },
      dismiss_stale_reviews:           true,
      require_code_owner_reviews:      true,
      required_approving_review_count: isMain ? 2 : 1,
      require_last_push_approval:      true,
      bypass_pull_request_allowances:  { users: [], teams: [], apps: [] },
    },
    restrictions,
    required_linear_history:          false,
    allow_force_pushes:               false,
    allow_deletions:                  false,
    required_conversation_resolution: ruled && existing ? !!existing.required_conversation_resolution?.enabled : true,
    lock_branch:                      isMain,
    block_creations:                  false,
  };
}

// ── HTTP helpers ──────────────────────────────────────────────────────────────

function httpRequest(method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const bodyStr = body !== undefined ? JSON.stringify(body) : undefined;
    const req = https.request(
      {
        hostname: 'api.github.com',
        path:     urlPath,
        method,
        headers: {
          Authorization:          `Bearer ${TOKEN}`,
          'User-Agent':           'apply-branch-protection-single/1.0',
          Accept:                 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(bodyStr ? {
            'Content-Type':   'application/json',
            'Content-Length': Buffer.byteLength(bodyStr),
          } : {}),
        },
      },
      res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => resolve({
          status:  res.statusCode,
          headers: res.headers,
          raw:     Buffer.concat(chunks).toString(),
        }));
      }
    );
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function api(method, endpoint, body) {
  const urlPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const res = await httpRequest(method, urlPath, body);
  if (res.status === 429) {
    const wait = parseInt(res.headers['retry-after'] || '60', 10);
    console.warn(`  [429 - sleeping ${wait}s ...]`);
    await new Promise(r => setTimeout(r, wait * 1000));
    return api(method, endpoint, body);
  }
  let parsed = null;
  try { parsed = JSON.parse(res.raw || 'null'); } catch { /* non-JSON response */ }
  return { status: res.status, body: parsed };
}

// ── Branch helpers ────────────────────────────────────────────────────────────

async function branchExists(branch) {
  const r = await api('GET', `/repos/${ORG}/${REPO}/branches/${branch}`);
  return r.status === 200;
}

async function getCurrentProtection(branch) {
  const r = await api('GET', `/repos/${ORG}/${REPO}/branches/${branch}/protection`);
  if (r.status === 200) return r.body;
  if (r.status === 404) return null;
  throw new Error(`cannot read branch protection (HTTP ${r.status})`);
}

// True if a ruleset already requires approving reviews on the branch.
async function reviewsRuledBy(branch) {
  const r = await api('GET', `/repos/${ORG}/${REPO}/rules/branches/${branch}?per_page=100`);
  if (r.status !== 200 || !Array.isArray(r.body)) throw new Error(`cannot read branch rules (HTTP ${r.status})`);
  return r.body.some(x => x.type === 'pull_request' && x.parameters?.required_approving_review_count >= 1);
}

async function putProtection(branch, body) {
  return api('PUT', `/repos/${ORG}/${REPO}/branches/${branch}/protection`, body);
}

async function enableSignatures(branch) {
  // POST to enable; 200 = already enabled, 201 = newly enabled.
  return api('POST', `/repos/${ORG}/${REPO}/branches/${branch}/protection/required_signatures`, {});
}

async function getRepoDefaultBranch() {
  const r = await api('GET', `/repos/${ORG}/${REPO}`);
  return r.status === 200 ? r.body.default_branch : 'dev';
}

async function getRefSha(branch) {
  const r = await api('GET', `/repos/${ORG}/${REPO}/git/ref/heads/${branch}`);
  return r.status === 200 ? r.body.object?.sha : null;
}

async function createBranch(branch, sha) {
  return api('POST', `/repos/${ORG}/${REPO}/git/refs`, { ref: `refs/heads/${branch}`, sha });
}

// ── Dry-run diff ──────────────────────────────────────────────────────────────

function diffProtection(existing, target) {
  const changes = [];
  if (!existing) {
    changes.push('no existing protection - full template will be applied');
    return changes;
  }
  const pr = existing.required_pull_request_reviews;
  const tp = target.required_pull_request_reviews;
  const check = (label, cur, want) => { if (cur !== want) changes.push(`${label}: ${cur} -> ${want}`); };
  const actors = a => [
    ...(a?.users || []).map(u => u.login ?? u),
    ...(a?.teams || []).map(t => t.slug ?? t),
    ...(a?.apps  || []).map(p => p.slug ?? p),
  ].join(',');

  if (tp) {
    check('required_approving_review_count', pr?.required_approving_review_count ?? 0, tp.required_approving_review_count);
    check('require_code_owner_reviews',      pr?.require_code_owner_reviews ?? false,  tp.require_code_owner_reviews);
    check('dismiss_stale_reviews',           pr?.dismiss_stale_reviews ?? false,       tp.dismiss_stale_reviews);
    check('require_last_push_approval',      pr?.require_last_push_approval ?? false,  tp.require_last_push_approval);
    check('dismissal_restrictions',          actors(pr?.dismissal_restrictions),       actors(tp.dismissal_restrictions));
    check('bypass_pull_request_allowances',  actors(pr?.bypass_pull_request_allowances), actors(tp.bypass_pull_request_allowances));
  }
  if (target.required_status_checks) {
    check('required_status_checks.strict', existing.required_status_checks?.strict ?? false, target.required_status_checks.strict);
  }
  check('enforce_admins',                  existing.enforce_admins?.enabled ?? false, target.enforce_admins);
  check('required_conversation_resolution', existing.required_conversation_resolution?.enabled ?? false, target.required_conversation_resolution);
  check('required_linear_history',         existing.required_linear_history?.enabled ?? false, target.required_linear_history);
  check('allow_force_pushes',              existing.allow_force_pushes?.enabled ?? true, target.allow_force_pushes);
  check('allow_deletions',                 existing.allow_deletions?.enabled ?? true,    target.allow_deletions);
  check('lock_branch',                     existing.lock_branch?.enabled ?? false,       target.lock_branch);
  check('block_creations',                 existing.block_creations?.enabled ?? false,   target.block_creations);
  const er = existing.restrictions;
  check('push_users', (er?.users || []).map(u => u.login).join(','), (target.restrictions?.users || []).join(','));
  check('push_teams', (er?.teams || []).map(t => t.slug).join(','), (target.restrictions?.teams || []).join(','));
  return changes;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  // Confirm the repo exists.
  const repoRes = await api('GET', `/repos/${ORG}/${REPO}`);
  if (repoRes.status === 404) {
    console.error(`Error: repository ${ORG}/${REPO} not found (or token lacks access).`);
    process.exit(1);
  }
  if (repoRes.status !== 200) {
    console.error(`Error: HTTP ${repoRes.status} reading ${ORG}/${REPO}: ${repoRes.body?.message || '?'}`);
    process.exit(1);
  }

  const BRANCHES = ['dev', 'main'];
  const results = {
    run_date: new Date().toISOString(),
    mode:     DRY_RUN ? 'dry-run' : 'apply',
    org:      ORG,
    repo:     REPO,
    branches: {},
  };

  let noPushRestrictions = false;
  let noStatusChecks     = false;

  const fail = (branch, err) => {
    results.branches[branch] = { status: 'error', message: err.message };
    console.log(`  ${branch}: ERROR - ${err.message}`);
  };

  for (const branch of BRANCHES) {
    let ruled = false;
    try {
      if (branch === 'dev') ruled = await reviewsRuledBy(branch);
    } catch (err) { fail(branch, err); continue; }
    const exists = await branchExists(branch);
    let branchWasCreated = false;

    if (!exists) {
      // dev or main: create from default branch.
      if (DRY_RUN) {
        results.branches[branch] = { status: 'will-create' };
        console.log(`  ${branch}: does not exist - WILL CREATE from default branch`);
        continue;
      }
      const defaultBranch = await getRepoDefaultBranch();
      const sha = await getRefSha(defaultBranch);
      if (!sha) {
        results.branches[branch] = { status: 'error', message: `Cannot get SHA from ${defaultBranch}` };
        console.log(`  ${branch}: ERROR - cannot get SHA from ${defaultBranch}`);
        continue;
      }
      const createRes = await createBranch(branch, sha);
      if (createRes.status !== 201) {
        const msg = createRes.body?.message || `HTTP ${createRes.status}`;
        results.branches[branch] = { status: 'error', message: `Branch creation failed: ${msg}` };
        console.log(`  ${branch}: ERROR creating branch - ${msg}`);
        continue;
      }
      branchWasCreated = true;
      console.log(`  ${branch}: created from ${defaultBranch}`);
    }

    let current;
    try { current = await getCurrentProtection(branch); } catch (err) { fail(branch, err); continue; }
    const targetBody = buildProtectionBody(branch, current, ruled);

    if (!targetBody.restrictions)          noPushRestrictions = true;
    if (!targetBody.required_status_checks) noStatusChecks = true;

    if (DRY_RUN) {
      const changes = diffProtection(current, targetBody);
      changes.push('required_signatures: (will ensure enabled)');
      const status = changes.length > 1 ? 'will-update' : 'compliant';
      results.branches[branch] = { status, changes };
      console.log(`  ${branch}: ${status.toUpperCase()}`);
      changes.forEach(c => console.log(`      - ${c}`));
    } else {
      const putRes = await putProtection(branch, targetBody);
      if (putRes.status === 200) {
        const sigRes = await enableSignatures(branch);
        const sigOk  = sigRes.status === 200 || sigRes.status === 201;
        results.branches[branch] = {
          status:                      sigOk ? 'updated' : 'incomplete',
          branch_created:              branchWasCreated,
          required_signatures_enabled: sigOk,
          ...(sigOk ? {} : {
            signatures_http_status: sigRes.status,
            signatures_message:     sigRes.body?.message || `HTTP ${sigRes.status}`,
          }),
          push_restrictions_present:   !!targetBody.restrictions,
          status_checks_present:       !!targetBody.required_status_checks,
        };
        if (sigOk) {
          console.log(`  ${branch}: updated (signatures enabled)`);
        } else {
          console.log(`  ${branch}: INCOMPLETE - protection updated, but signatures NOT enabled (${results.branches[branch].signatures_message}); re-run to retry`);
        }
      } else {
        const msg = putRes.body?.message || `HTTP ${putRes.status}`;
        results.branches[branch] = { status: 'error', http_status: putRes.status, message: msg };
        console.log(`  ${branch}: ERROR - ${msg}`);
      }
    }
  }

  console.log();
  console.log('-'.repeat(60));
  if (noPushRestrictions) {
    console.log('WARN: no push restrictions present on one or more branches.');
    console.log('      Re-run with --push-teams=core-codeowners to set them.');
  }
  if (noStatusChecks) {
    console.log('INFO: no required CI status checks on one or more branches.');
    console.log('      If the repo has GitHub Actions workflows, add required checks manually.');
  }

  if (OUTPUT) {
    fs.writeFileSync(OUTPUT, JSON.stringify(results, null, 2));
    console.log(`\nResults written to ${OUTPUT}`);
  }
  if (Object.values(results.branches).some(b => b.status === 'error' || b.status === 'incomplete')) process.exitCode = 1;
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
