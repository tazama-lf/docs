#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
'use strict';

/**
 * assign-team-access.js
 *
 * Assigns the standardized tazama-lf team-access template to a SINGLE repository.
 *
 * This is the single-repository companion to apply-branch-protection.js, used
 * during new-repository setup (see Guides/new-repository-setup-guide.md). It takes
 * a `--repo` argument and does not require an audit file. The organization
 * defaults to `tazama-lf`.
 *
 * Team template (GitHub API uses 'push' for the UI's 'Write'):
 *   contributors:          push      (Write)   - contributors, including system integrators
 *   staff:                 push      (Write)   - Tazama / Linux Foundation staff
 *   core-codeowners:       maintain  (Maintain) - staff code owners
 *   community-codeowners:  push      (Write)   - community code owners
 *   triagers:              triage    (Triage)  - issue and pull request triage
 *   bots:                  push      (Write)   - CI bot and service accounts
 *
 * The template is authoritative: a team whose current permission differs from the
 * template (higher or lower) is reported and, with --apply, set to the template
 * value.
 *
 * Usage:
 *   node assign-team-access.js --repo=<name>                  # dry-run (default)
 *   node assign-team-access.js --repo=<name> --apply          # apply changes
 *   node assign-team-access.js --repo=<name> --org=tazama-lf --token=<token>
 *
 * Token:
 *   Pass --token=<token> or set GITHUB_TOKEN / GH_TOKEN.
 *   Scopes - classic PAT: repo + admin:org (write:org); fine-grained: Administration
 *   (write) on the repo and Members (read/write) on the org.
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

const TOKEN   = argv.token || process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
const ORG     = argv.org || 'tazama-lf';
const REPO    = argv.repo;
const DRY_RUN = !argv.apply;
const OUTPUT  = argv.output || null;

if (!TOKEN) {
  console.error('Error: No GitHub token. Pass --token=<token> or set GITHUB_TOKEN.');
  process.exit(1);
}
if (!REPO) {
  console.error('Error: --repo=<name> is required.');
  process.exit(1);
}

// ── Team template ─────────────────────────────────────────────────────────────
// permission values: pull (Read), triage (Triage), push (Write), maintain (Maintain), admin (Admin)

const TEAMS = [
  { slug: 'contributors',         permission: 'push' },
  { slug: 'staff',                permission: 'push' },
  { slug: 'core-codeowners',      permission: 'maintain' },
  { slug: 'community-codeowners', permission: 'push' },
  { slug: 'triagers',             permission: 'triage' },
  { slug: 'bots',                 permission: 'push' },
];

// UI label for each API permission value, for readable output.
const LABEL = { pull: 'Read', triage: 'Triage', push: 'Write', maintain: 'Maintain', admin: 'Admin' };

console.log(`Mode:   ${DRY_RUN ? 'DRY RUN  (pass --apply to make changes)' : 'APPLY'}`);
console.log(`Target: ${ORG}/${REPO}`);
console.log();

// ── HTTP helpers ──────────────────────────────────────────────────────────────

function httpRequest(method, urlPath, body, accept = 'application/vnd.github+json') {
  return new Promise((resolve, reject) => {
    const bodyStr = body !== undefined ? JSON.stringify(body) : undefined;
    const req = https.request(
      {
        hostname: 'api.github.com',
        path:     urlPath,
        method,
        headers: {
          Authorization:          `Bearer ${TOKEN}`,
          'User-Agent':           'assign-team-access-single/1.0',
          Accept:                 accept,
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

async function api(method, endpoint, body, accept) {
  const urlPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const res = await httpRequest(method, urlPath, body, accept);
  if (res.status === 429) {
    const wait = parseInt(res.headers['retry-after'] || '60', 10);
    console.warn(`  [429 - sleeping ${wait}s ...]`);
    await new Promise(r => setTimeout(r, wait * 1000));
    return api(method, endpoint, body, accept);
  }
  let parsed = null;
  try { parsed = JSON.parse(res.raw || 'null'); } catch { /* non-JSON / empty response */ }
  return { status: res.status, body: parsed };
}

// ── Team helpers ──────────────────────────────────────────────────────────────

/**
 * Return the team's current permission on the repo as an API value
 * ('admin' | 'maintain' | 'push' | 'triage' | 'pull'), or null if the team
 * has no access, or 'missing-team' if the team itself does not exist.
 */
async function getCurrentPermission(slug) {
  // Without the repository media type GitHub answers 204 with no permission detail.
  const r = await api('GET', `/orgs/${ORG}/teams/${slug}/repos/${ORG}/${REPO}`, undefined,
    'application/vnd.github.v3.repository+json');
  if (r.status === 404) {
    // Distinguish "team has no repo access" from "team does not exist".
    const t = await api('GET', `/orgs/${ORG}/teams/${slug}`);
    if (t.status === 404) return 'missing-team';
    if (t.status === 200) return null;
    throw new Error(`cannot read team (HTTP ${t.status})`);
  }
  if (r.status === 204) return 'unknown';       // access exists, no detail returned
  if (r.status === 200) {
    const p = r.body?.permissions || {};
    return p.admin ? 'admin' : p.maintain ? 'maintain' : p.push ? 'push' : p.triage ? 'triage' : 'pull';
  }
  throw new Error(`cannot read team access (HTTP ${r.status})`);
}

async function setPermission(slug, permission) {
  return api('PUT', `/orgs/${ORG}/teams/${slug}/repos/${ORG}/${REPO}`, { permission });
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

  const results = {
    run_date: new Date().toISOString(),
    mode:     DRY_RUN ? 'dry-run' : 'apply',
    org:      ORG,
    repo:     REPO,
    teams:    {},
  };

  let missingTeams = false;
  let errors       = false;

  for (const { slug, permission } of TEAMS) {
    let current;
    try {
      current = await getCurrentPermission(slug);
    } catch (err) {
      errors = true;
      results.teams[slug] = { status: 'error', desired: permission, message: err.message };
      console.log(`  ${slug}: ERROR - ${err.message} - skipped`);
      continue;
    }

    if (current === 'missing-team') {
      missingTeams = true;
      results.teams[slug] = { status: 'missing-team', desired: permission };
      console.log(`  ${slug}: TEAM NOT FOUND in ${ORG} - skipped`);
      continue;
    }

    const want = `${permission} (${LABEL[permission]})`;
    const have = current === null ? 'none' : `${current} (${LABEL[current] || current})`;
    const compliant = current === permission;

    if (DRY_RUN) {
      const status = compliant ? 'compliant' : 'will-update';
      results.teams[slug] = { status, current, desired: permission };
      console.log(`  ${slug}: ${status.toUpperCase()}  (have: ${have} -> want: ${want})`);
    } else if (compliant) {
      results.teams[slug] = { status: 'compliant', current, desired: permission };
      console.log(`  ${slug}: compliant (${want})`);
    } else {
      const res = await setPermission(slug, permission);
      if (res.status === 204) {
        results.teams[slug] = { status: 'updated', from: current, desired: permission };
        console.log(`  ${slug}: updated (${have} -> ${want})`);
      } else {
        errors = true;
        const msg = res.body?.message || `HTTP ${res.status}`;
        results.teams[slug] = { status: 'error', http_status: res.status, message: msg };
        console.log(`  ${slug}: ERROR - ${msg}`);
      }
    }
  }

  console.log();
  console.log('-'.repeat(60));
  if (missingTeams) {
    console.log('WARN: one or more template teams do not exist in this organization.');
    console.log('      Create the team or correct the template before relying on access.');
  }
  if (errors) {
    console.log('WARN: one or more assignments failed. Review the errors above.');
  }

  if (OUTPUT) {
    fs.writeFileSync(OUTPUT, JSON.stringify(results, null, 2));
    console.log(`\nResults written to ${OUTPUT}`);
  }
  if (errors || missingTeams) process.exitCode = 1;
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
