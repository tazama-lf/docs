<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- Last reviewed: 2026-11-06 -->

# Tazama - Onboarding Guide for Contributors

| **Author**     | **Version** | **Date**    |
|----------------|-------------|-------------|
| Fatima Ali     | 1.0         | 28-Aug-2025 |
| Muhammad Arif  | 1.1         | 03-Sep-2025 |
| Fatima Ali     | 1.2         | 12-Sep-2025 |
| Umair Khan     | 1.3         | 12-Sep-2025 |
| Justus Ortlepp | 1.4         | 06-Nov-2026 |

<u>Table of Contents</u>

- [How to use this guide](#how-to-use-this-guide)
- [Tazama – Documentation Sequence](#tazama--documentation-sequence)
- [Developer Do’s & Don’ts Guidelines](#developer-dos--donts-guidelines)
  - [Do](#do)
  - [Don’t](#dont)
  - [Quick Pre-PR Checklist](#quick-pre-pr-checklist)
- [Tazama – GitHub Organizations](#tazama--github-organizations)
- [Tazama – Project Management](#tazama--project-management)
- [Troubleshooting](#troubleshooting)
- [Appendix A - Useful links](#appendix-a---useful-links)

## How to use this guide

This guide is focused on all Tazama contributors who will be actively working on the Tazama open source software project.

Tazama provides comprehensive documentation on GitHub. However, this information can be overwhelming and therefore this guide will help you in navigating the right resources.

It is important that you follow all the steps and do not skip any sections otherwise you can miss out on important information. These rules are not set in stone - these are best practices but there can always be exceptions to the rule. Check your facts and get a second opinion from the Tazama product team or the community before breaking one of these practices.

After completing this guide and consuming all the relevant links you will have good working knowledge of the documentation, repositories and setting up environments for Tazama.

All sections include direct links to the official docs and repos.

## Tazama – Documentation Sequence

[Tazama.org](https://Tazama.org) is an open source, real-time transaction monitoring platform for Fraud & AML detection. It evaluates payments against configurable rules, aggregates behavioral signals into scenarios called “typologies”, and can raise alerts or interdict transactions based on sufficient evidence of suspicious behavior.

1.  A good starting point, this video contains Tazama architecture, use cases and a demo of the Tazama Core detection engine <https://www.youtube.com/watch?v=ji1X1Y8ajxc>.

2.  Documentation for Tazama is accessible at [https://github.com/tazama-lf/docs](https://github.com/tazama-lf/docs) - start with the README at the root of the repository.

3.  This is an excellent document for understanding the message ingestion and routing:

    <https://github.com/tazama-lf/docs/blob/dev/Guides/upstream-and-downstream-integration-guide.md>.

4.  If you would like to see Tazama in action, you can deploy the entire platform in your own environment from the <https://github.com/tazama-lf/tazama-stack> repository. Note that this repository deploys Tazama via Docker Compose and is intended for exploration, development, testing and demonstration purposes only. If you want to deploy Tazama into a production environment you should refer to the <https://github.com/tazama-lf/tazama-helm> repository which will walk you through a deployment onto Kubernetes.

5.  Read this Contribution Guide to understand the contribution process:

    <https://github.com/tazama-lf/.github/blob/main/CONTRIBUTING.md>

6.  You’re ready to set up Dev Environment. Put on the cape of an open-source developer and dive in! <https://github.com/tazama-lf/docs/blob/dev/Guides/dev-set-up-environment.md>

7.  With great power comes great responsibility. It is important to follow the rules while you’re contributing to Tazama repositories. These links are **important,** and they will help you with following best practices.\

    <https://github.com/tazama-lf/docs/blob/dev/Guides/definition-of-done.md>

    <https://github.com/tazama-lf/docs/blob/dev/Guides/dev-coding-practices.md>

    <https://github.com/tazama-lf/docs/blob/dev/Guides/committing-changes.md>

## Developer Do’s & Don’ts Guidelines

### Do

1.  **Always work from a logged issue** in each individual repo. No issue, no change. Always tag the issue in the PR that resolves it.

2.  **Scope small, focused PRs.** One feature/fix per PR; keep changes strictly in scope. Touch only modules/files required for the feature/fix; include only necessary dependents (types/DTOs, tests, configs, minimal docs).

3.  **Pull dev first.** Merge early to avoid drift and conflicts. The default Tazama branch is main and a clone will deliver main on your local by default – make sure you switch to dev as soon as you clone and branch from there and not main.

4.  **Follow branch naming.** feat-\<your-org\>/\<scope\>; use **feat → dev** PR flow. The default Tazama branch is main and a PR will target main by default – make sure your PR targets dev and not main.

5.  **Adhere to the commit message prefixes** as defined in the commit messages guide <https://github.com/tazama-lf/docs/blob/dev/Guides/committing-changes.md>.

6.  **Always GPG sign your commits**

7.  **Always add a Developer Certificate of Origin (DCO) signature to your PR**

8.  **Run local checks before committing.** Prettier, ESLint, TypeScript typecheck, and unit tests must be clean.

    1.  **TIP:** If you are using Unix-based systems (MAC, Linux) ensure that you have scripting rights to enable Husky to run. Do not disable Husky as a workaround.

9.  **Use shared libraries correctly.** (frms-coe-lib, frms-coe-startup-lib, auth-lib, etc.) Coordinate versions and **validate breaking changes with the Tazama product team** before upgrades. Our shared libraries are at the top of our ecosystem and they are closely coupled by design - you must evaluate changes across the entire system, and a change to a core library must be rolled out to all consumers and must be properly tested end-to-end.

10. **Keep dependencies aligned.** Periodically bump to supported and secure versions in a coordinated manner. This includes our shared libraries whenever they are updated, but also the dozens of Dependabot and npm audit alerts we get to address flaws and vulnerabilities in our upstream dependencies. If you are working in a repo that is lagging behind the recommended versions of its dependencies, it is highly recommended that you update the dependencies in the repo’s package.json.

    1.  **EXCEPTION**: The linting and prettier dependencies should be left untouched. A change to these dependencies will very likely have a knock-on effect en the source code across the repository and will force you to make a vast number of changes beyond the scope of your task and will result in very noisy PRs.

11. **Organize by concern.** Keep interfaces and utilities in dedicated folders.

12. **Centralize shared logic.** Prefer utilities/middleware and **use framework patterns** (e.g., Fastify preHandler) over duplicating code. However, early abstraction is an anti-pattern and may cause unnecessary refactoring and dependency management across the platform later – do not centralize functionality for the sake of centralizing. Tazama’s suggested approach is to centralize only on the second or third repeat of a specific segment of common functionality. This applies to abstraction/centralization within a repository, and also out of a repository to a shared library.

13. **Follow domain/industry naming.** Respect **ISO20022 UpperCamelCase field casing** when dealing with ISO20022 data structures in the code, even if the casing conflicts with our own preferred **Tazama lowerCamelCase** field casing standard.

14. **Write defensive, strongly-typed code.** Null/undefined checks, input validation, error boundaries, strong typing in function signatures; **prefer schema validation** over ad-hoc checks.

    1.  **NOTE:** Tazama is a forward-chaining engine. To keep our real-time performance promise, we avoid validating information that has already been validated, or can be assured of validity, by previous processors in the chain. Validation is only required at external ingestion points – after that, we let TypeScript types and interfaces and Protobuf definitions handle validation as much as possible.

15. **Log actionable context** with the shared logger and **return explicit errors** when preconditions fail.

    1.  **NOTE:** Never log to the console. If you’re logging to the console to help you debug an issue, remember to remove it before you commit your changes.

16. **Standardize data shape.** Prefer one canonical format/field name across services.

17. **Document behavior changes.** Update README, config samples (.env.example), and Postman environments when endpoints/params change; reference user stories/requirements.

18. **Practice least privilege for configs/secrets.** Use placeholders in .env.example; **never commit secrets**. Avoid making **critical identifiers** env-configurable if they should come via code/requests.

19. **Use existing functionality when available** and ensure **all referenced functions exist** (no placeholders). Every bit of code needs to exist for a reason. Trust your types. **Be Precise and intentional.**

20. **Maintain precision in comments.** Remove time-bound tags (e.g., calling the standard signature “new”); keep docs current. Always ask: "Why am I adding this comment?" Don't state the obvious: the code can explain itself. Only write comments for complicated code blocks, function definitions or code existing as part of some weird logic.

    1.  **NOTE:** Functions, especially centralized shared library functions, should be prefaced with a complete DOCString.

21. **Seek consistency.** When unsure, check sibling services and established patterns for a precedent.

22. **Maintain healthy test coverage.** Add/adjust tests that map 1:1 to the change.Tazama test coverage expectations is 95%. Ensure tests are meaningful and test all logical code branches. Endeavor to write red (failing) tests before you change the source code and then code to green (success).

23. **Default responsibly.** Provide defaults only when they don’t hide errors or change semantics. Default at the earliest point in the chain. Centralize validation (schemas/guards/middleware), avoid redundant checks already guaranteed upstream, and return explicit errors when preconditions fail.

24. **Be precise about variable/identifier casing & naming.** Use **camelCase** for vars/functions, **PascalCase** for classes/types/DTOs, **UPPER_SNAKE_CASE** for constants/environment keys.

    1.  **EXCEPTION:** ISO20022 objects and variables remain faithful to the **PascalCase** ISO20022 format in which the messages are ingested at the TMS API.

### Don’t

1.  **Don’t refactor unrelated code** or broaden PR scope. Avoid repo-wide formatting or opportunistic cleanups.

2.  **Don’t include AI-generated comments** or clutter with obvious remarks.

3.  **Don’t push directly to dev or main.** Always use a feature branch and PR; require **≥2 reviews**.

    1.  The Tazama main branches are locked.

    2.  The Tazama dev branch won’t accept pushes.

4.  **Don’t break API contracts** (types/DTOs/message schemas) without an agreed **RFC + migration plan** and approval from the Tazama Product team and/or Technical Steering Committee.

    1.  The **Tazama Technical Steering Committee** meets fortnightly on Thursdays at 17:00 SAST, according to the public calendar available here: <https://zoom-lfx.platform.linuxfoundation.org/meetings/tazama>

    2.  If you have an issue that requires TSC attention, log it in the TSC repository at <https://github.com/tazama-lf/technical-steering-committee>

5.  **Don’t duplicate logic** across routes/functions; **don’t scatter** critical validation/business rules - centralize them.

6.  **Don’t commit large binaries, credentials, or local artifacts** (.env, dumps, coverage, build outputs).

7.  **Don’t hard-code IP addresses, URIs, credentials or any variable/configurable information** that should be an environment variable. Make it an environment variable up-front or you’re going to forget later.

8.  **Don’t hard-code optional features as dependencies**, especially external services that now need to be deployed just to get your component working. Aim for encapsulated and independent execution whenever reasonable and if close coupling is required, make sure the deployment accommodates the complete stack.

9.  **Don’t disable lint rules** (// eslint-disable)

    1.  If linting is creating an issue with your commit, disable only for a single case, and for a single line or code block. Never use blanket disable. An accompanying comment should explain why it's impossible to conform.

10. **Don’t force-push protected branches** (dev, main). Force-push only your own feature branch when fixing history.

    1.  If force push is unavoidable or essential, ensure that you still run the pre-commit enforcement setup, e.g. Husky (for linting and unit tests).

11. **Don’t pull values from ambiguous sources.** Use the correct, explicitly defined field; avoid “workarounds” for missing data - raise needs upstream.

12. **Don’t skip validation** of claims/tokens/credentials or validate only part of the required data.

13. **Don’t allow silent failures/fallbacks.** Make error paths explicit.

14. **Don’t deviate from established patterns** across similar services without justification; aim for consistency.

15. **Don’t rely on type assertions/casts** where proper typing can enforce invariants.

    1.  You can use type assertion when applicable, but only from a wide type to a narrow type. For example:

        ```typescript
        Handler1 | handler2 | handler 3 as Handler1
        ```

16. **Don’t keep unused or redundant code** or add unnecessary checks when invariants are enforced upstream. **Never** push code that has been commented out.

17. **Don’t support multiple formats/field names** for the same purpose without a migration plan, unless backwards compatibility is required, and when using it mark the function as deprecated so it can be safely removed in a future iteration.

18. **Don’t introduce config/code that weakens security, data integrity, or business rules.**

19. **Don’t forget to update signatures/params/data structures** when you change how data flows.

20. **Don’t use unanchored anonymous async functions** or “fire-and-forget” promises; always handle async properly.

21. **Don't include IDE specific files**, as this is only used when testing the application in Visual Studio Code.

22. **Don’t update the following repositories** without consulting the Tazama Product team:

    1.  Tazama Stack: <https://github.com/tazama-lf/tazama-stack>

    2.  Postman tests: <https://github.com/tazama-lf/postman>

    3.  Default system configuration: <https://github.com/frmscoe/tms-configuration>

### Quick Pre-PR Checklist

You need to ensure you go through it before creating your PR:

1.  Make sure you are working from an issue logged in the repo where you are working. Every repo. No issue, no change.

2.  Branch is feat-\<your-org\>/\<scope\>, always branched from dev

3.  Only in-scope changes; no unrelated refactors

4.  Prettier, ESLint, TS typecheck, unit tests all pass locally (ensure Husky runs on commit and push)

5.  Shared libs used correctly; versions coordinated; no breaking upgrade surprises

6.  Dependabot/npm audit flagged dependencies updated (except linting)

7.  Defensive code + schema validation; strong typing in signatures

8.  Actionable logging; explicit error paths; no silent fallbacks

9.  Docs updated (README, .env.example, Postman envs) per behavior/API changes

10. No secrets/binaries/artifacts committed

11. Consistent with sibling services and framework patterns

12. Create a draft PR at first and only open the PR when ready for review.

13. Remember to tag the issue you are working on in the PR under the Development widget on the right sidebar.

14. CodeRabbit will perform an initial review on your diff. Any CodeRabbit review comments must be addressed, either by updating the code or by commenting why you’re not updating the code.

15. At least two reviewers requested; no force-pushes to shared branches.

    1.  The first reviewer must be a developer from your own team.

    2.  The second reviewer must be a Tazama or Community Code owner (these are generally automatically added).

    3.  The Tazama team will not review or approve your PR until your internal reviewer has done so.

16. **All commits are DCO signed-off and GPG-signed; signature shows “Verified” on GitHub**.

## Tazama – GitHub Organizations

- Public Repositories that contain Core Tazama Processors:\
  <https://github.com/tazama-lf>

- Private Repositories that contain Rules definitions:\
  <https://github.com/frmscoe>

- Read-only mirror of private rule repositories:\
  <https://github.com/tazama-rules>

## Tazama – Project Management

If your team is planning to make a large number of changes across the Tazama platform, contact the Tazama Product team so that a dedicate project container can be set up on GitHub for your work.

## Troubleshooting

- If you come across an issue or you have a question, you can check the Tazama FAQ at <https://faq.tazama.org> to see if the question has been previously asked.

- Reach out for the support on the Tazama Slack via the \#get-help channel. You can request access to the Tazama Slack at [https://www.tazama.org/slack-access](https://www.tazama.org/slack-access/).

## Appendix A - Useful links

- Docs Home - [https://github.com/tazama-lf/docs](https://github.com/tazama-lf/docs)

- TMS API (doc) - [https://github.com/tazama-lf/docs/blob/dev/Product/transaction-monitoring-service-api.md](https://github.com/tazama-lf/docs/blob/dev/Product/transaction-monitoring-service-api.md)

- Event Director (doc) - [https://github.com/tazama-lf/docs/blob/dev/Product/event-director.md](https://github.com/tazama-lf/docs/blob/dev/Product/event-director.md)

- Rule Processors (doc) - [https://github.com/tazama-lf/docs/blob/dev/Product/rule-processor-overview.md](https://github.com/tazama-lf/docs/blob/dev/Product/rule-processor-overview.md)

- Typology Processing (doc) - [https://github.com/tazama-lf/docs/blob/dev/Product/typology-processing.md](https://github.com/tazama-lf/docs/blob/dev/Product/typology-processing.md)

- Event Adjudicator (doc) - <https://github.com/tazama-lf/docs/blob/dev/Product/event-adjudicator.md>

- Tazama Stack (repo) - [https://github.com/tazama-lf/tazama-stack](https://github.com/tazama-lf/tazama-stack)

- Postman (repo) - [https://github.com/tazama-lf/postman](https://github.com/tazama-lf/postman)

- TMS service (repo) - [https://github.com/tazama-lf/tms-service](https://github.com/tazama-lf/tms-service)

- Event Director (repo) - [https://github.com/tazama-lf/event-director](https://github.com/tazama-lf/event-director)

- Typology Processor (repo) - [https://github.com/tazama-lf/typology-processor](https://github.com/tazama-lf/typology-processor)

- Event Adjudicator (repo) - <https://github.com/tazama-lf/event-adjudicator>

- Demo UI (repo) - [https://github.com/tazama-lf/tazama-demo](https://github.com/tazama-lf/tazama-demo)

- Tazama Helm (repo) - <https://github.com/tazama-lf/tazama-helm>

- Community technical page - [https://www.tazama.org/community/technical/](https://www.tazama.org/community/technical/)

- Website - [https://www.tazama.org/](https://www.tazama.org/)
