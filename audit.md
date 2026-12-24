# QNotes Archive Project Audit

**Audit date:** 2026-11-15  
**Project state audited:** current working tree at `C:\Computer\Project\QNotes`

## Project Overview

QNotes is a Node.js/Express server-rendered archive for questions and answers. It uses EJS, MongoDB/Mongoose, Passport, Cloudinary-backed uploads, and a Vercel Node deployment configuration. The application is separated into route, controller, model, utility, and view directories. The taxonomy merge utility uses MongoDB transactions, and several Mongoose schemas define useful uniqueness and query indexes.

This report reviews first-party application source, configuration, templates, client code, and dependency metadata. It is a static audit, not a penetration test or a live-browser review. `node_modules` internals and media files were not read individually; dependency advisories were checked with `npm audit`, and a check for references to `public/assets` found none in application views, scripts, or styles. That directory contains 1,596 files totaling approximately 33.03 MB.

The worktree was already dirty before this audit, with tracked modifications and untracked files. Findings describe the current working tree and do not attribute those changes to this audit. The local `.env` file was not read and is ignored by Git. No application source was changed. After the audit, a separate user-authorized dependency-only follow-up modified [package.json](./package.json) and [package-lock.json](./package-lock.json); see “Post-audit remediation.”

### Audit limitations

- The delegated source-security pass returned “No security vulnerabilities found in the reviewed changes,” but supplied no file-coverage list. That result cannot establish that every route and security control in the complete application was reviewed. Accordingly, application-code categories not evidenced below are **not verified**, not passed.
- No production deployment, authenticated workflow, database migration, upload, or cross-device browser test was performed.
- `npm audit` and `npm outdated` use registry metadata as of the audit date. “Outdated” means an update was available at that date; it is not, by itself, a vulnerability.
- The repository's test command is a placeholder and exits with an error; no application test suite was available.

## Security Audit

### Confirmed dependency findings

The initial `npm audit` run reported **12 affected package entries: 2 Critical, 5 High, and 5 Moderate**. Resolved versions below are the pre-remediation audit snapshot. Transitive packages can still be present in production installs unless excluded by the deployment build.

The file line numbers in the table refer to that pre-remediation snapshot.

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🔴 CRITICAL | [package-lock.json](./package-lock.json) | 2132 | SEC-01 — `mongoose` 9.7.4: audit advisories include `sanitizeFilter` bypasses, discriminator-key casting bypass, and prototype-pollution/collection-poisoning conditions. This is a direct runtime dependency. | 10/10 |
| 2 | 🔴 CRITICAL | [package-lock.json](./package-lock.json) | 2707 | SEC-02 — `proxy-addr` 2.0.7 (transitive through Express): IP spoofing via IPv4-mapped IPv6 trust-subnet handling. Impact depends on proxy/IP trust use. | 10/10 |
| 3 | 🟠 HIGH | [package-lock.json](./package-lock.json) | 588 | SEC-03 — `body-parser` 2.3.0 (transitive through Express): denial of service involving trailing bytes after a compressed request body. | 10/10 |
| 4 | 🟠 HIGH | [package-lock.json](./package-lock.json) | 625, 1367 | SEC-04 — `brace-expansion` 5.0.7 and 2.1.2: multiple expansion-length, recursion, and complexity denial-of-service advisories. | 10/10 |
| 5 | 🟠 HIGH | [package.json](./package.json), [package-lock.json](./package-lock.json) | 29; 1816 | SEC-05 — `joi` 18.2.3: audit advisories include prototype pollution in message handling and denial-of-service paths. It is used by the application's validation schema. | 10/10 |
| 6 | 🟠 HIGH | [package.json](./package.json), [package-lock.json](./package-lock.json) | 33; 2213 | SEC-06 — `multer` 2.2.0: audit advisories include multipart denial of service, file-descriptor/disk-write cleanup problems, and file-size limit bypass under an asynchronous filter race. | 10/10 |
| 7 | 🟠 HIGH | [package.json](./package.json), [package-lock.json](./package-lock.json) | 34; 2328 | SEC-07 — `nodemailer` 9.0.3: audit advisories include address parsing, recipient validation, and denial-of-service issues. The application search found only a commented Nodemailer import; confirm whether this direct dependency is still needed. | 10/10 |
| 8 | 🟡 MEDIUM | [package-lock.json](./package-lock.json) | 79 | SEC-08 — `@eslint/config-array` 0.23.5: affected through its minimatch dependency; primarily a lint/tooling exposure. | 9/10 |
| 9 | 🟡 MEDIUM | [package.json](./package.json), [package-lock.json](./package-lock.json) | 26; 1029 | SEC-09 — `eslint` 10.7.0: affected through minimatch; primarily a development/tooling exposure, but it is currently declared as a production dependency. | 9/10 |
| 10 | 🟡 MEDIUM | [package-lock.json](./package-lock.json) | 1376, 2058 | SEC-10 — `minimatch` 5.1.9 and 10.2.5 (transitive): glob-parts amplification can cause denial of service in consumers processing attacker-controlled patterns. | 9/10 |
| 11 | 🟡 MEDIUM | [package.json](./package.json), [package-lock.json](./package-lock.json) | 35; 2337 | SEC-11 — `nodemon` 3.1.14: audit reports a minimatch-related moderate issue. It is a development tool but is currently declared as a production dependency. | 9/10 |
| 12 | 🟡 MEDIUM | [package-lock.json](./package-lock.json) | 2735 | SEC-12 — `qs` 6.15.3 (transitive through Express/body-parser): audit advisories include array-limit parsing and denial-of-service cases. | 10/10 |

**Initial recommendation:** update direct dependencies and their lockfile-resolved transitive dependencies to audited patched releases, then run compatibility tests and `npm audit` again. Do not rely on changing only the manifest: deploy from the verified lockfile.

### Post-audit remediation

Following the user's request to fix the highest-severity findings, the direct dependency ranges for Mongoose, Joi, and Multer were raised to patched releases. Their lockfile tree and the affected `body-parser`, `proxy-addr`, and `brace-expansion` transitive packages were updated. Nodemailer was removed because no active application import was found.

A subsequent `npm audit` reported **0 Critical, 0 High, and 4 Moderate** findings. The remaining packages are `@eslint/config-array`, `eslint`, `minimatch`, and `nodemon`; they were not changed because they are Moderate findings outside the requested highest-severity scope. The audit command exits nonzero while these advisories remain.

### Application security coverage and residual risk

The following controls need a documented, file-by-file review and deployment verification before the application can be considered production-security-reviewed:

- Authentication, account verification, password policy, Passport serialization, session fixation, and login throttling.
- Role enforcement on every admin and content-mutation route; object ownership checks and IDOR coverage.
- CSRF protection for state-changing form and JSON requests.
- Session cookie flags, session secret configuration/rotation, proxy trust, and HTTPS behavior on the deployed Vercel origin.
- Server-side upload size/type/content validation, Cloudinary access controls, upload cleanup, and failure recovery.
- NoSQL/operator injection, user-controlled regular expressions, open redirects, SSRF, command injection, and prototype-pollution exposure in request handlers.
- Helmet/security headers, CORS policy, request-size limits, rate limits, production error responses, and sensitive-data logging.
- EJS output-context handling and browser-side DOM sinks across all rendered and client code.

These are not marked “pass” because the delegated reviewer did not report per-file coverage and no runtime security tests were possible. Review the deployed environment and all route/middleware paths before public release.

## Architecture Review

### What is good

- Clear separation between [routers/](./routers), [controller/](./controller), [models/](./models), [utils/](./utils), and [views/](./views).
- `ExpressError` and a shared Express error handler provide a common error path.
- Taxonomy merge operations are grouped behind a transaction helper in [taxonomyMerge.js](./utils/taxonomyMerge.js).
- The deployment target is explicitly described by [vercel.json](./vercel.json), and persistent sessions use MongoDB storage rather than only process memory.

### Findings

- **ARCH-01 — Serverless lifecycle needs deployment validation (Medium).** [app.js](./app.js#L149) connects to MongoDB and calls `app.listen()` while the module is being loaded, while [vercel.json](./vercel.json) configures `app.js` as a Vercel Node function. This can create lifecycle, cold-start, or resource-management problems in a serverless runtime. Verify a production-like deployment and separate import-safe handler initialization from local listening if required.
- **ARCH-02 — Route and controller responsibilities are uneven (Low).** [controller/department.js](./controller/department.js) combines public taxonomy listing, admin mutations, merging, and cascading deletion. [app.js](./app.js) also contains application setup, cron behavior, and database startup. This makes change review and focused testing harder; keep related behavior cohesive and independently testable.
- **ARCH-03 — Production configuration is not reproducible from repository contents alone (Medium).** Secrets and live MongoDB/Cloudinary/email settings are external, and there is no deployment validation record. Keep values out of source, document required variable names and deployment settings, and validate them at startup without printing secret values.

## Database Audit

- **DB-01 — Subject deletion is destructive despite the UI's stated guard (High).** [deleteSubject](./controller/department.js#L374) finds all questions for a subject, deletes their Cloudinary assets, deletes associated answers and questions, and then deletes the subject. The confirmation text in [taxonomy.ejs](./views/ADMIN/taxonomy.ejs) says the subject “cannot be deleted while questions reference it.” This mismatch can cause unexpected permanent content loss. Choose and consistently implement either a non-empty delete guard or a clearly disclosed cascade with a content preview, deliberate confirmation, and recovery plan.
- **DB-02 — Bulk deletion bypasses document deletion hooks and leaves reports orphaned (High).** `deleteSubject` uses `QuestionAnswer.deleteMany()` and `Questions.deleteMany()`. The report cleanup hooks in [questionAnswer.js](./models/questionAnswer.js#L44) and [questionSchema.js](./models/questionSchema.js#L91) are `findOneAndDelete` hooks, so they do not clean reports for those bulk operations. Reports can remain with references to removed targets. Centralize deletion semantics and explicitly remove or preserve related reports consistently.
- **DB-03 — Database and Cloudinary changes are not atomic (Medium).** Subject/question/answer deletion removes remote assets and database records in separate operations. A later database failure can leave records with missing assets; a remote failure can block or partially complete deletion. Use a staged deletion/retry strategy and database transactions where supported; record partial failures for recovery.
- **DB-04 — Taxonomy migration can partially apply (Medium).** [migrateTaxonomy](./init/migrateTaxonomy.js) updates questions one at a time and creates taxonomy documents before validating all references. A later exception leaves earlier changes committed. Use a transaction where deployment topology supports it, or add a resumable dry-run/checkpoint and backup/rollback procedure.
- **DB-05 — Referential integrity is application-managed (Medium).** [Question](./models/questionSchema.js) and [QuestionAnswer](./models/questionAnswer.js) hold reciprocal references, while [Report](./models/reports.js) stores a polymorphic target reference. MongoDB does not enforce these references. Several bulk deletion paths bypass hooks, so orphaned answers/reports are possible. Add consistency checks and ensure every deletion path maintains both sides.
- **DB-06 — Report access patterns lack supporting indexes (Medium).** [reports.js](./models/reports.js) declares no indexes, while [dashboard](./controller/dashboard.js#L4) loads reports sorted by `createdAt` and report submission checks `reportedBy`/`targetId`. Add indexes based on measured query plans, such as a `createdAt` sort index and a compound lookup index, after confirming workload and uniqueness requirements.
- **DB-07 — Reference arrays can grow without a defined bound (Medium).** [questionAnswer.js](./models/questionAnswer.js#L27) stores all upvotes and downvotes as arrays in one answer document. As usage grows, the document grows and concurrent read/modify/save votes can overwrite one another or produce inconsistent counts. Define a scale limit or use a vote collection/atomic update model with uniqueness per user and answer.

## Performance Audit

- **PERF-01 — Question listings are unpaginated and fully populated (High).** [index](./controller/question.js#L17) calls `Questions.find(query)` without a result limit, then populates every owner, department, and subject. [listOfSubjects](./controller/department.js#L86) has the same unbounded behavior. [home.ejs](./views/UI_MAIN/home.ejs) additionally renders a full detail modal for each question. Memory, query time, HTML size, and browser DOM cost grow with the full archive. Add server-side pagination/cursors, select only displayed fields, and render details on demand.
- **PERF-02 — Tag search is not supported by a suitable index (Medium).** [index](./controller/question.js#L21) builds a case-insensitive regular-expression search over `tags`; [questionSchema.js](./models/questionSchema.js) has no tags index. This can scan the collection and may not benefit from ordinary indexes. Normalize searchable tags and evaluate an index/search design using `explain()` on representative data.
- **PERF-03 — Admin pages load unbounded collections (Medium).** [dashboard](./controller/dashboard.js#L4) renders all reports, and [adminTaxonomy](./controller/department.js#L127) loads all departments/subjects plus aggregates. The taxonomy controller also compares candidate records with nested filters, which is quadratic as lists grow. Paginate/report-filter admin data and compute candidate groups in a bounded or pre-grouped way.
- **PERF-04 — Public static tree is large and appears disconnected (Medium).** [public/assets/](./public/assets) contains 1,596 files (about 33.03 MB); no references were found from application views, client scripts, or styles. [app.js](./app.js#L61) serves the whole `public` directory statically, so these files are deployable/requestable even if not linked. Confirm which assets are intentional and exclude unused demo/media bundles from production output.
- **PERF-05 — Shared assets load on every page (Low).** [boilarplate.ejs](./views/LAYOUT/boilarplate.ejs) loads multiple global stylesheets and client scripts, including the AI widget scripts, on auth and admin pages too. Scope page-only assets where practical and use production caching/compression at the hosting layer.
- **PERF-06 — External asset availability is a runtime dependency (Low).** The shared layout loads Bootstrap, Bootstrap Icons, and Google Fonts from external origins. A CDN outage or restrictive network policy degrades rendering. Consider self-hosting or documenting the fallback strategy; the Bootstrap stylesheet and bundle have integrity attributes, while the icons/font links do not.

## Frontend Audit

- **UI-01 — Email verification page is disconnected from the active route flow (Medium).** [auth.js](./routers/auth.js#L42) comments out the `/verify-email` route, while [verifyEmail.ejs](./views/ADMIN/verifyEmail.ejs#L15) posts to it and links to `/register`. The active signup path is `/signup`; the page therefore does not form a working user flow. Either reconnect the intended flow end-to-end or remove/replace the stale page and links.
- **UI-02 — Terms text contains Markdown delimiters in HTML (Low).** [termsAndConditions.ejs](./views/UI_MAIN/termsAndConditions.ejs#L48) renders `**QNotes AI Solver**` literally because EJS does not interpret Markdown. Use semantic HTML emphasis or plain text.
- **UI-03 — Page title and description are global (Low).** [boilarplate.ejs](./views/LAYOUT/boilarplate.ejs#L7) uses the same title/description for every route, reducing page-specific browser context and search previews. Supply route-appropriate values through the existing render context.
- **UI-04 — Detail templates assume optional references exist (Medium).** [questionView.ejs](./views/UI_MAIN/questionView.ejs) reads `question.owner.name` and later uses `question.owner._id`; the owner field in [questionSchema.js](./models/questionSchema.js) is not required. Legacy or partially migrated records without owners can fail to render. Guard missing references and present an explicit fallback.
- **UI-05 — Visual behavior has not been browser-validated (Low).** The templates use responsive Bootstrap layouts and the editorial stylesheet provides focus states, but no live viewport, keyboard, contrast, or assistive-technology test was run. Verify narrow screens, modals, form errors, navigation, and reduced-motion behavior before release.

## Code Quality Audit

- **CQ-01 — The configured test command is not a test suite (Medium).** `npm test` prints “no test specified” and exits with status 1. No first-party test files were found in the application directories. Add focused tests for route authorization, validation, upload failure cleanup, taxonomy merges/deletion, and vote concurrency before changing high-risk flows.
- **CQ-02 — Error handler references an undeclared `next` (Medium).** [formForPostQuestion](./controller/question.js#L115) catches an error and calls `next(err)` although `next` is not a function parameter. On a render-data/database failure, the catch path raises a `ReferenceError` instead of forwarding the original error. Accept and use `next`, or rethrow the original error under the repository's Express 5 async error pattern.
- **CQ-03 — Inactive verification handler also references an undeclared `next` (Low while route is inactive; Medium if re-enabled).** [postVerifyEmail](./controller/auth.js#L61) calls `next(err)` in a callback but does not accept `next`. Fix the error path before restoring the route.
- **CQ-04 — Dead imports and commented-out implementations add noise (Low).** [app.js](./app.js#L42) imports `Department`, `Subject`, `questionIndex`, `Question`, and `find` without active use; it also destructures middleware that is not used in that file. [taxonomy.js](./utils/taxonomy.js) and [department.js](./controller/department.js) retain sizable superseded/commented blocks. Remove only after confirming no tooling or migration depends on them.
- **CQ-05 — Dependency/tooling responsibilities are mixed (Low).** `eslint` and `nodemon` are declared in `dependencies`, and there is no lint script. Move development-only tools to `devDependencies` and expose a repeatable lint command after confirming the deployment install process.
- **CQ-06 — User-facing wording and identifiers contain avoidable typos (Low).** Examples include “Upgradradtion successfull” and “Deletation successfull” in [question.js](./controller/question.js) and [answer.js](./controller/answer.js), and the `rade` variable in [department.js](./controller/department.js). Correct these as part of a separately reviewed wording/cleanup change.

## Dependencies Audit

### Vulnerability and update status

The full vulnerability list and severity are in **SEC-01 through SEC-12** above. At the pre-remediation check on the audit date, `npm outdated --json` also reported these direct dependency updates:

| Package | Installed | Wanted within declared range | Latest reported |
|---|---:|---:|---:|
| `@getbrevo/brevo` | 6.0.2 | 6.2.0 | 6.2.0 |
| `@google/genai` | 2.11.0 | 2.32.0 | 3.3.0 |
| `cloudinary` | 2.10.0 | 2.11.0 | 2.11.0 |
| `dotenv` | 17.4.2 | 17.4.2 | 18.0.10 |
| `ejs` | 6.0.1 | 6.0.1 | 7.0.2 |
| `eslint` | 10.7.0 | 10.15.0 | 10.15.0 |
| `express` | 5.2.1 | 5.3.0 | 5.3.0 |
| `joi` | 18.2.3 | 18.3.2 | 18.3.2 |
| `mongoose` | 9.7.4 | 9.12.1 | 9.12.1 |
| `multer` | 2.2.0 | 2.5.0 | 2.5.0 |
| `nodemailer` | 9.0.3 | 9.1.1 | 10.5.0 |
| `passport-local-mongoose` | 9.1.0 | 9.2.1 | 9.2.1 |

The remaining declared packages were not reported as outdated by that pre-remediation command. Compatibility, changelogs, and major-version migration requirements were not tested. Prioritize security patches over routine freshness updates, update the lockfile, and run tests/build/deployment checks after each coherent batch.

### Additional package observations

- `nodemailer` has no active import found in application source; its only search match is a commented import in [sendEmail.js](./utils/sendEmail.js). Confirm whether it should remain installed.
- `router` is declared but application route files use Express routers; no active `require("router")` was found.
- `path` is a Node.js built-in used by [app.js](./app.js); the separately declared npm package named `path` is unnecessary for that import.
- Development tools are included in the production dependency set. This increases the production dependency tree and brings their audit findings into production installs.

## Production Readiness Checklist

| Area | Status | Evidence / action |
|---|---|---|
| Authentication | **Not verified for production** | Passport is present, but the email-verification page/route is disconnected; define and test the intended account-verification policy. |
| Authorization | **Not verified** | No complete per-route authorization evidence was returned by the delegated review. Test user/admin/owner checks for every mutation and ID parameter. |
| HTTPS | **Not verified** | Confirm TLS termination and canonical HTTPS behavior in the live Vercel deployment. |
| Environment variables | **Partially evidenced** | Local `.env` is ignored and was not read. Document and validate required variables at deployment/startup. |
| Sessions | **Not verified end-to-end** | Mongo-backed session storage is configured; verify production secret, expiry, rotation, and multi-instance behavior. |
| Cookies | **Not verified end-to-end** | Test Secure, HttpOnly, SameSite, and HTTPS behavior in the deployed environment. |
| Uploads | **Partially verified** | Multer's High advisories were patched; verify server-side limits, content checks, and interrupted-upload cleanup. |
| Cloudinary | **Not verified live** | Validate credentials, upload/delete permissions, allowed resource types, and partial-failure recovery. |
| MongoDB | **Partially evidenced** | Mongoose was upgraded to a patched release; review references/cascades and validate production database topology/backups. |
| Validation | **Partially evidenced** | Joi was upgraded to a patched release; validation still lacks an application test suite. |
| Logging | **Needs production review** | Morgan and `console` logging are used. Confirm production format, retention, access, and absence of tokens/PII. |
| Error handling | **Needs repair/testing** | Shared error handling exists; the question-form catch path uses an undeclared `next`. |
| Rate limiting | **Not verified** | No rate-limit validation or load test was performed. |
| Helmet / security headers | **Not verified** | No security-header test was performed against a deployed response. |
| CORS | **Not verified** | Verify whether cross-origin access is needed and enforce an explicit allowlist if so. |
| XSS | **Not verified end-to-end** | EJS escaped interpolation is used in inspected templates, but full output contexts and client sinks were not independently covered. |
| CSRF | **Not verified** | Test all state-changing HTML and JSON routes with cross-site requests. |
| Injection | **Not verified end-to-end** | Patch affected Mongoose/Joi and test all query construction with adversarial inputs. |
| Deployment | **Needs validation** | Verify Vercel function lifecycle against `app.listen()` during module import; no production-like deployment was run. |

## Prioritized Fix List

Estimated risk describes the risk of making the recommended change, not the current finding severity.

### Critical

1. **Patch Mongoose advisory — Resolved in the dependency follow-up.**  
   **File:** [package.json](./package.json), [package-lock.json](./package-lock.json)  
   **Function:** N/A — dependency  
   **Problem:** Installed Mongoose 9.7.4 has Critical audit findings.  
   **Reason:** The advisories concern query sanitization, discriminator casting, and prototype handling in a database layer used throughout the application.  
   **Recommended fix:** Upgrade to a patched compatible release, regenerate/verify the lockfile, and run database/query regression tests.  
   **Estimated difficulty:** Medium  
   **Estimated risk:** Medium

2. **Patch transitive `proxy-addr` — Resolved in the dependency follow-up.**  
   **File:** [package-lock.json](./package-lock.json)  
   **Function:** N/A — transitive dependency  
   **Problem:** Resolved `proxy-addr` 2.0.7 has a Critical IP-spoofing advisory.  
   **Reason:** Proxy/IP-derived behavior can be unsafe when the affected trust handling is relied upon.  
   **Recommended fix:** Upgrade to a patched compatible Express dependency tree and verify proxy/IP handling in the deployed environment.  
   **Estimated difficulty:** Low–Medium  
   **Estimated risk:** Low–Medium

### High

3. **Resolve High npm advisories — Resolved in the dependency follow-up.**  
   **File:** [package.json](./package.json), [package-lock.json](./package-lock.json)  
   **Function:** N/A — dependencies  
   **Problem:** High findings affect `body-parser`, `brace-expansion`, `joi`, `multer`, and `nodemailer` (SEC-03 through SEC-07).  
   **Reason:** The audit includes request-parser and upload denial-of-service risks, prototype-pollution/DoS validation paths, and vulnerable transitive/build components.  
   **Recommended fix:** Upgrade patched versions and all affected transitive resolutions; remove `nodemailer` if confirmed unused; repeat `npm audit` and test request parsing, validation, and uploads.  
   **Estimated difficulty:** Medium  
   **Estimated risk:** Medium

4. **Align subject deletion behavior with the admin UI.**  
   **File:** [controller/department.js](./controller/department.js), [taxonomy.ejs](./views/ADMIN/taxonomy.ejs)  
   **Function:** [deleteSubject](./controller/department.js#L374)  
   **Problem:** Deleting one subject cascades to its questions, answers, and Cloudinary files although the UI says deletion is blocked when questions exist.  
   **Reason:** An admin can unintentionally destroy published user content. The bulk deletes also bypass report cleanup hooks.  
   **Recommended fix:** Decide whether deletion is blocked or explicitly cascading; make UI text, preview/confirmation, report handling, and recovery behavior consistent.  
   **Estimated difficulty:** Medium–High  
   **Estimated risk:** Medium

### Medium

5. **Paginate public and admin collections.**  
   **File:** [controller/question.js](./controller/question.js), [controller/department.js](./controller/department.js), [controller/dashboard.js](./controller/dashboard.js), [home.ejs](./views/UI_MAIN/home.ejs)  
   **Function:** `index`, `listOfSubjects`, `adminTaxonomy`, `dashboard`  
   **Problem:** Full result sets are populated and rendered, including one modal per question.  
   **Reason:** Memory, database work, and page size grow with the archive.  
   **Recommended fix:** Add bounded pagination and field selection, add indexes after query-plan measurement, and load details on demand.  
   **Estimated difficulty:** Medium–High  
   **Estimated risk:** Medium

6. **Make database/storage deletion and migration recoverable.**  
   **File:** [controller/department.js](./controller/department.js), [controller/question.js](./controller/question.js), [controller/answer.js](./controller/answer.js), [init/migrateTaxonomy.js](./init/migrateTaxonomy.js)  
   **Function:** `deleteSubject`, `deleteQuestionItsAssociates`, `deleteAnswer`, `migrateTaxonomy`  
   **Problem:** Multi-step MongoDB and Cloudinary operations can partially complete; migration writes are not transactional.  
   **Reason:** Failures can leave dangling references, deleted files still referenced in MongoDB, or half-migrated records.  
   **Recommended fix:** Add tested transaction/retry/checkpoint procedures, backups, and reconciliation tooling appropriate to the deployment topology.  
   **Estimated difficulty:** High  
   **Estimated risk:** Medium–High

7. **Repair error forwarding in the question form handler.**  
   **File:** [controller/question.js](./controller/question.js)  
   **Function:** [formForPostQuestion](./controller/question.js#L115)  
   **Problem:** The catch block calls `next(err)` although `next` is not declared.  
   **Reason:** A database/render-data failure is replaced by a `ReferenceError`, obscuring the original failure.  
   **Recommended fix:** Accept `next` or rethrow using the established Express 5 async-handler convention.  
   **Estimated difficulty:** Low  
   **Estimated risk:** Low

8. **Replace the placeholder test command and test critical flows.**  
   **File:** [package.json](./package.json)  
   **Function:** `scripts.test`  
   **Problem:** `npm test` intentionally exits with “no test specified”; no first-party tests were found.  
   **Reason:** High-risk changes have no repeatable regression guard.  
   **Recommended fix:** Add focused tests for route permissions, validation, cascade cleanup, migrations, vote concurrency, and upload failures.  
   **Estimated difficulty:** Medium–High  
   **Estimated risk:** Low

9. **Validate and document Vercel startup behavior.**  
   **File:** [app.js](./app.js), [vercel.json](./vercel.json)  
   **Function:** `main` / `app.listen`  
   **Problem:** Importing the configured function connects to MongoDB and starts a listener.  
   **Reason:** Serverless function lifecycle behavior differs from a long-lived Express server and was not tested.  
   **Recommended fix:** Verify with a production-like Vercel deployment; separate serverless handler initialization from local server startup if necessary.  
   **Estimated difficulty:** Medium  
   **Estimated risk:** Medium

### Low

10. **Resolve the stale verification UI/route.**  
    **File:** [routers/auth.js](./routers/auth.js), [views/ADMIN/verifyEmail.ejs](./views/ADMIN/verifyEmail.ejs), [controller/auth.js](./controller/auth.js)  
    **Function:** verification route and [postVerifyEmail](./controller/auth.js#L61)  
    **Problem:** The route is commented out, the view posts to it, and its return link uses `/register`; the inactive handler also has an undeclared `next` callback reference.  
    **Reason:** The displayed email-verification workflow cannot be completed as linked.  
    **Recommended fix:** Reconnect and test the intended flow or remove the stale UI; correct error forwarding before re-enabling it.  
    **Estimated difficulty:** Medium  
    **Estimated risk:** Low

11. **Remove confirmed dead code and unused production packages.**  
    **File:** [app.js](./app.js), [utils/taxonomy.js](./utils/taxonomy.js), [controller/department.js](./controller/department.js), [package.json](./package.json)  
    **Function:** unused imports/commented implementations  
    **Problem:** Dead imports/blocks and apparently unused `router`, `path`, and `nodemailer` packages increase maintenance and dependency surface.  
    **Reason:** Unused code obscures active behavior and can keep avoidable packages in deployed dependency trees.  
    **Recommended fix:** Confirm usage, remove dead code/dependencies, and move development tooling to `devDependencies`.  
    **Estimated difficulty:** Low  
    **Estimated risk:** Low

12. **Review and trim the unreferenced public asset tree.**  
    **File:** [public/assets/](./public/assets)  
    **Function:** N/A — static assets  
    **Problem:** 1,596 files / approximately 33 MB are exposed under the static directory and have no references from inspected app views/scripts/styles.  
    **Reason:** They increase deployment size and may expose prototype/demo pages unintentionally.  
    **Recommended fix:** Confirm ownership and intended public availability; exclude unused assets from the production build.  
    **Estimated difficulty:** Low–Medium  
    **Estimated risk:** Low

13. **Correct stale page copy and global metadata.**  
    **File:** [termsAndConditions.ejs](./views/UI_MAIN/termsAndConditions.ejs), [boilarplate.ejs](./views/LAYOUT/boilarplate.ejs)  
    **Function:** Terms page and shared layout  
    **Problem:** Markdown emphasis is printed literally, and every route shares one title and description.  
    **Reason:** This reduces readability and page-specific browser/search context.  
    **Recommended fix:** Use semantic emphasis and supply route-specific metadata through render locals.  
    **Estimated difficulty:** Low  
    **Estimated risk:** Low

---

# Full Re-Audit — 2026-12-24

## Re-Audit Scope and Status

This second pass was performed against the current working tree and the tracked source. It inspected the application entry point, routes, controllers, middleware, models, configuration, views, tests, package manifests, lockfile, and dependency graph. It did not expose or alter `.env` values and did not make application-source changes.

The audit also recorded pre-existing dirty files and test additions as separate evidence:

- [controller/question.js](./controller/question.js) has an uncommitted change that removed a `try/catch` wrapper around taxonomy rendering.
- [package.json](./package.json) is uncommitted and now uses `node --test`.
- [tests/security.test.js](./tests/security.test.js) and [tests/app.test.js](./tests/app.test.js) are untracked test additions.
- [views/UI_MAIN/questionView.ejs](./views/UI_MAIN/questionView.ejs) and [views/UI_MAIN/termsAndConditions.ejs](./views/UI_MAIN/termsAndConditions.ejs) have uncommitted view edits.

These changes were not modified during this audit.

## Updated Security Audit

### Critical

**CRIT-01 — `cross-spawn` command-injection advisory**

- **Location:** transitive dependency in `node_modules/cross-spawn`, used through the current development dependency chain.
- **Evidence:** `npm audit` reports `cross-spawn` versions `7.0.0-7.1.0` with three Windows command/argument injection advisories, including GHSA-ghv9-86vm-4v8m.
- **Risk:** On a Windows build/development environment, crafted input or package configuration reaching process spawning can execute unintended commands.
- **Impact:** Developer workstation compromise or CI compromise with repository, secrets, or deployment credentials in scope.
- **Severity:** Critical.
- **Confidence:** 9/10.
- **Recommendation:** Upgrade `cross-spawn` to a fixed `>=7.1.1` resolution and verify that `npm audit` is clean in CI. Pin/lock the resolution where necessary.

### High

**HIGH-01 — State-changing routes have no CSRF token protection**

- **Location:** [app.js](./app.js), [routers/auth.js](./routers/auth.js), [routers/question.js](./routers/question.js), [routers/answer.js](./routers/answer.js), [routers/report.js](./routers/report.js), [routers/admin.js](./routers/admin.js), [routers/department.js](./routers/department.js).
- **Evidence:** No CSRF middleware or synchronizer-token implementation appears in the application, while POST, PUT, DELETE, and logout actions accept authenticated browser sessions.
- **Risk:** A malicious website can induce a logged-in user's browser to submit unintended state changes.
- **Impact:** Account actions, reports, answer/question changes, administrative taxonomy changes, and report deletions could be performed without the user's intent.
- **Severity:** High.
- **Confidence:** 10/10.
- **Recommendation:** Add framework-standard CSRF protection for all cookie-authenticated state changes. Include one-time/rotating tokens in forms and reject unsafe cross-origin requests. Exempt no user state-changing route without a documented token or same-origin verification.

**HIGH-02 — Session cookies are not explicitly `secure`, `sameSite`, or production-configured**

- **Location:** [app.js](./app.js#L64-L79).
- **Evidence:** The session cookie has `httpOnly` and age settings but no `secure` or `sameSite`. There is no `trust proxy` setting, Helmet configuration, or forced HTTPS middleware. `.env` is ignored and not tracked.
- **Risk:** Session cookies can be transmitted or replayed in insecure contexts and are more exposed to cross-site request and proxy handling scenarios.
- **Impact:** Session hijacking or CSRF amplification in public deployment.
- **Severity:** High.
- **Confidence:** 9/10.
- **Recommendation:** Set `cookie.secure: true`, `sameSite: "lax"` or stricter, and verify cookie behavior behind the deployment proxy. Configure `trust proxy` only for the known deployment proxy and enforce HTTPS at the reverse proxy/application.

**HIGH-03 — No authentication, upload, report, or AI rate limiting**

- **Location:** [routers/auth.js](./routers/auth.js), [routers/answer.js](./routers/answer.js), [routers/question.js](./routers/question.js), [routers/report.js](./routers/report.js), [routers/ai.js](./routers/ai.js), [app.js](./app.js).
- **Evidence:** Passport login/signup and Gemini, upload, report, and repeated vote routes have no rate-limiter middleware or request throttling.
- **Risk:** Automated password guessing, account creation, report spam, repeated uploads, and Gemini cost abuse are not bounded.
- **Impact:** Credential compromise, storage/API cost abuse, moderator disruption, and denial of service.
- **Severity:** High.
- **Confidence:** 10/10.
- **Recommendation:** Add per-IP and per-user limits for login, signup, password recovery, reporting, upload, voting, and AI calls. Persist counters for multi-instance deployments and respond with retry information.

**HIGH-04 — Subject deletion destroys questions and answers despite UI restrictions**

- **Location:** [controller/department.js](./controller/department.js#L378-L447), [views/ADMIN/taxonomy.ejs](./views/ADMIN/taxonomy.ejs#L136).
- **Evidence:** The delete UI says the subject cannot be deleted while questions reference it, but `deleteSubject` deletes Cloudinary assets, all matching answers, all matching questions, and the subject itself. It does not use a reference guard.
- **Risk:** An authenticated admin can cause bulk destructive data loss, and this can be invoked directly even if the UI wording suggests otherwise.
- **Impact:** Loss of questions, solutions, and answer/question assets; orphaned or stale report records.
- **Severity:** High.
- **Confidence:** 10/10.
- **Recommendation:** Enforce a server-side guard for referenced subjects or require a separate, explicit admin confirmation flow. Prefer a transaction and post-mutation Cloudinary cleanup after database success.

**HIGH-05 — Answer deletion trusts the question ID but not the answer-question relationship**

- **Location:** [routers/answer.js](./routers/answer.js), [utils/middleware.js](./utils/middleware.js#L77-L97), [controller/answer.js](./controller/answer.js#L128-L150).
- **Evidence:** `isAuthor` verifies ownership of `answerId` but does not verify that the answer belongs to `id`. `deleteAnswer` deletes the answer and removes `answerId` from the supplied question ID.
- **Risk:** An authenticated author/admin can send mismatched route parameters to delete an owned answer and alter a separate question's reference array.
- **Impact:** Cross-object integrity damage and potentially confusing or incorrect question state.
- **Severity:** High.
- **Confidence:** 8/10.
- **Recommendation:** Load the answer and verify both ownership and `answer.question.equals(id)` before edit/delete operations. Reject mismatched IDs with 404 or 400.

**HIGH-06 — Active Mongoose and MongoDB driver advisories**

- **Location:** [package.json](./package.json), [package-lock.json](./package-lock.json), [app.js](./app.js#L151).
- **Evidence:** `npm audit` reports Mongoose 9.12.1 with a high-severity `sanitizeProjection` field-information disclosure advisory; the range is fixed in Mongoose `>=9.12.2`. The MongoDB driver also has a moderate OIDC ENVIRONMENT advisory fixed in `>=7.9.0`.
- **Risk:** Known projection or OIDC configuration bypass behavior is present in the current resolved dependency graph.
- **Impact:** Potential field disclosure or credential/bearer-token exposure if affected configuration paths are reachable.
- **Severity:** High.
- **Confidence:** 9/10.
- **Recommendation:** Upgrade Mongoose and the MongoDB driver to fixed versions, synchronize the lockfile and installed tree, rerun dependency and application tests, and verify no `sanitizeProjection` or OIDC callback configuration uses affected behavior.

**HIGH-07 — `ws` memory-exhaustion denial-of-service advisory**

- **Location:** transitive dependency `node_modules/ws`, resolved through the current dependency tree.
- **Evidence:** `npm audit` reports `ws >=8.0.0 <8.23.0` as high severity for unbounded automatic pong responses.
- **Risk:** The vulnerable WebSocket implementation may consume excessive memory under crafted traffic.
- **Impact:** Process memory exhaustion and service interruption if a reachable WebSocket path uses the vulnerable library.
- **Severity:** High.
- **Confidence:** 8/10.
- **Recommendation:** Upgrade `ws` to `>=8.23.0`, verify fixed transitive resolution, and rerun `npm audit`.

### Medium

**MED-01 — No security headers or Helmet configuration**

- **Location:** [app.js](./app.js).
- **Evidence:** Helmet is not imported or configured, and no explicit security-header middleware is present.
- **Risk:** The application lacks standardized CSP, frame protections, MIME sniffing protection, HSTS, and referrer policy controls at the Express layer.
- **Impact:** Increased exposure to clickjacking, MIME confusion, and XSS-related attack impact.
- **Severity:** Medium.
- **Confidence:** 9/10.
- **Recommendation:** Add Helmet with a CSP appropriate for Bootstrap, Google Fonts, Cloudinary, jsDelivr, and other deployed origins. Add HSTS at the reverse proxy/application and verify CSP does not require unsafe-inline unless unavoidable.

**MED-02 — Email verification is disabled while local signup is fully activated**

- **Location:** [controller/auth.js](./controller/auth.js#L7-L38), [routers/auth.js](./routers/auth.js), [utils/sendEmail.js](./utils/sendEmail.js).
- **Evidence:** Signup generates OTP state but the email send and verification routes are commented out. `postLogIn` accepts unverified users and users can be fully authenticated.
- **Risk:** Accounts can be created with arbitrary or unowned email addresses; verification checks do not gate application access.
- **Impact:** Account-enumeration, abuse, spam, and false identity/profile records.
- **Severity:** Medium.
- **Confidence:** 10/10.
- **Recommendation:** Re-enable verification or remove dormant OTP code. Gate unverified accounts until verification succeeds and avoid logging in local users before the verification policy is complete.

**MED-03 — AI endpoint lacks prompt limits and exposes provider error text**

- **Location:** [routers/ai.js](./routers/ai.js#L6-L33).
- **Evidence:** The endpoint only rejects an empty prompt, sends the full prompt to the provider, and returns `err.message` in a 500 response.
- **Risk:** Oversized prompts increase provider cost and memory/time usage; provider implementation details may leak.
- **Impact:** API cost abuse, denial of service, and internal information disclosure.
- **Severity:** Medium.
- **Confidence:** 9/10.
- **Recommendation:** Enforce a strict prompt character limit, validate JSON shape, add usage quotas and timeouts, and return a generic provider-error response while logging details server-side.

**MED-04 — Report submission trusts target IDs and Referer for external redirects**

- **Location:** [controller/report.js](./controller/report.js), [models/reports.js](./models/reports.js), [views/UI_MAIN/questionView.ejs](./views/UI_MAIN/questionView.ejs#L344-L382).
- **Evidence:** Report POST has no target/relationship validation, and `res.redirect(req.headers.referer || "/question")` accepts an attacker-controlled Referer header.
- **Risk:** External or malformed report targets can be stored, and authenticated requests can be redirected to arbitrary origins.
- **Impact:** Open redirect, moderation queue pollution, and unreliable report linkage.
- **Severity:** Medium.
- **Confidence:** 9/10.
- **Recommendation:** Validate `targetId` and `reportOn` against existing Question/Answer records, restrict `reason` to an allowed set and length, and redirect only to a fixed local path or allowlisted same-origin path.

**MED-05 — Public cron endpoint is unauthenticated**

- **Location:** [app.js](./app.js#L112-L123).
- **Evidence:** `/api/execute-cron-task` is accessible to every caller and only writes a success log.
- **Risk:** External parties can trigger repeated calls and log noise.
- **Impact:** Operational noise, monitoring degradation, or abuse if the endpoint is later expanded.
- **Severity:** Medium.
- **Confidence:** 10/10.
- **Recommendation:** Require a deployment-provided secret or signed scheduler authentication, or remove the endpoint if no external cron service uses it.

**MED-06 — Bulk deletion paths bypass model post-delete hooks and can leave reports**

- **Location:** [controller/department.js](./controller/department.js#L381-L447), [models/questionSchema.js](./models/questionSchema.js), [models/questionAnswer.js](./models/questionAnswer.js).
- **Evidence:** Subject deletion uses `Question.deleteMany` and `QuestionAnswer.deleteMany`, bypassing `findOneAndDelete` post hooks that normally remove Report documents.
- **Risk:** Reports can remain with `targetId` values that no longer resolve.
- **Impact:** Orphaned moderation records, broken dynamic populate, and database integrity drift.
- **Severity:** Medium.
- **Confidence:** 10/10.
- **Recommendation:** Before bulk deletion, delete or archive reports for every affected question/answer ID in the same transactional workflow. Use MongoDB transactions for the complete mutation.

**MED-07 — The global error handler can expose database/provider messages**

- **Location:** [app.js](./app.js#L139-L147), [routers/ai.js](./routers/ai.js), [utils/middleware.js](./utils/middleware.js).
- **Evidence:** An unrecognized error is passed to the handler, which renders `err.message`; provider and database errors may be included. The AI route also directly returns provider `err.message`.
- **Risk:** Stack-independent error text can disclose configuration, identifiers, database behavior, or provider details.
- **Impact:** Reconnaissance and targeted follow-on attacks.
- **Severity:** Medium.
- **Confidence:** 8/10.
- **Recommendation:** Map known errors to safe messages/statuses and log full details only server-side. Render generic 500 text for unexpected exceptions.

**MED-08 — No MongoDB pagination or result limits**

- **Location:** [controller/question.js](./controller/question.js#L51), [controller/dashboard.js](./controller/dashboard.js), [controller/department.js](./controller/department.js#L99), [controller/department.js](./controller/department.js#L381).
- **Evidence:** Questions, reports, subjects, and subject deletion queries can load every matching document and populate relationships.
- **Risk:** Data volume increases memory use and response latency; dashboard/admin operations can become expensive.
- **Impact:** Timeout, memory pressure, and denial of service as the archive grows.
- **Severity:** Medium.
- **Confidence:** 10/10.
- **Recommendation:** Add indexed cursor/offset pagination, bounded response fields, and explicit limits. Add pagination to question lists and admin reports.

**MED-09 — Dependency advisories remain unresolved**

- **Location:** [package.json](./package.json), [package-lock.json](./package-lock.json).
- **Evidence:** The current `npm audit` reports 1 Critical, 2 High, 7 Moderate, and 0 Low advisories. It includes `cross-spawn`, Mongoose, `ws`, minimatch, semver, protobufjs, MongoDB, ESLint tooling, and Nodemon.
- **Risk:** Known vulnerabilities remain in runtime or build tooling.
- **Impact:** Ranges include command injection, denial of service, field disclosure, and OIDC credential exposure.
- **Severity:** Medium to Critical.
- **Confidence:** 10/10.
- **Recommendation:** Run scoped updates that resolve fixed ranges, starting with `cross-spawn`, Mongoose, `ws`, and then the Moderate advisories. Re-run both audit and tests after each dependency batch.

### Low

**LOW-01 — Test suite has two failing security/validation assertions**

- **Location:** [tests/security.test.js](./tests/security.test.js).
- **Evidence:** The valid Joi fixture omits required `examType`, `batch`, `year`, and `session` fields. The isAdmin test supplies no `isAuthenticated` function and creates asynchronous activity after the test ends.
- **Risk:** Tests do not provide a trustworthy pass/fail gate and may hide regressions.
- **Impact:** Reduced confidence in production changes.
- **Severity:** Low.
- **Confidence:** 10/10.
- **Recommendation:** Update fixtures and mocks, test real middleware behavior, and require the security suite to pass in CI.

**LOW-02 — XSS rendering is mostly escaped, but dynamic link/image data should be allowlisted**

- **Location:** [views/UI_MAIN/questionView.ejs](./views/UI_MAIN/questionView.ejs), [views/UI_MAIN/home.ejs](./views/UI_MAIN/home.ejs), [views/ADMIN/dashboard.ejs](./views/ADMIN/dashboard.ejs).
- **Evidence:** EJS `<%= ... %>` is used for user/database content, and no `<%-` is used with user fields. However, uploaded Cloudinary URLs and profile image URLs are inserted directly into `href/src`.
- **Risk:** If legacy or malformed URL fields contain `javascript:` or unexpected schemes, browser behavior could vary; stored URL validation is not schema-wide.
- **Impact:** Possible script or phishing link rendering, though no concrete stored-XSS sink was confirmed.
- **Severity:** Low.
- **Confidence:** 7/10.
- **Recommendation:** Store and validate URLs with HTTPS-only URL rules, restrict Cloudinary-hosted assets, and centralize output/link rendering.

## Updated Architecture Review

### What is good

- Authentication and ownership middleware are present for question/answer editing and deletion.
- Admin routes consistently use `isLoggedIn` and `isAdmin`.
- Question and answer upload flows include Multer size limits and signature checks.
- Cloudinary public IDs are random and filenames are not reused.
- EJS database/user content is generally escaped with `<%= ... %>`.
- Taxonomy merge functions use MongoDB sessions and reference-integrity assertions.
- Passwords are handled through Passport Local Mongoose rather than custom plaintext storage.
- Session data is stored in MongoDB rather than only in process memory.

### What could be improved

- Add CSRF, Helmet, HTTPS, cookie, and proxy configuration.
- Separate destructive admin operations from ordinary CRUD and add transaction/confirmation patterns.
- Add validation boundaries to reports, AI prompts, and route relationship parameters.
- Replace unbounded list queries with pagination.
- Complete or remove email verification and stale OTP code.
- Expand tests beyond simple unit fixtures and run them in CI.
- Move Cloudinary cleanup and database mutations into consistent transaction/rollback sequences.

## Updated Database Audit

### Findings

- Mongoose and taxonomic indexes exist for common question, department, subject, and ownership relationships.
- The subject-delete and bulk-delete paths can bypass hooks and create orphan reports.
- `QuestionAnswer.question` and report `targetId` relationships need stronger application validation.
- Question, report, and answer lists are unpaginated.
- There are no visible MongoDB collection-level schema constraints or migration/test database setup for every relationship.
- Transactions are used for taxonomy merge operations but not for destructive subject deletion or question/answer deletion.

### Recommendations

- Delete or archive reports before deleting targets.
- Use transactions for subject deletion and question/answer cascade operations.
- Add indexes for report lookup fields and pagination sort fields.
- Verify `QuestionAnswer.question` matches its parent question.
- Add migrations/checks for orphan documents and stale report targets.
- Add `maxlength` and validation to report reasons and answer text fields.

## Updated Performance Audit

### Findings

- Question index queries return every matching question and populate owner, department, and subject.
- Admin dashboard loads every report and populates dynamic targets.
- Subject deletion loads every matching question and populated answer in memory.
- Upload files are held in memory, limited to 15 MB images and 5 MB PDFs; four images plus PDF can consume meaningful server memory.
- Public static assets include a large demo/asset tree.
- The search filter uses a regular expression built from user input, although it escapes only no special characters due to its own sanitization path. No pagination or index on tags was found.

### Recommendations

- Add `.lean()`, projections, pagination, and stable sort indexes.
- Stream or increase limits only after load testing; consider Cloudinary signed uploads for large media.
- Remove unneeded public demo assets from deployment.
- Add an index for tag searches or use a dedicated search index/service.
- Add request timeout and provider timeout controls for AI calls.

## Updated Frontend Audit

### Findings

- Most user/database text is escaped through EJS.
- Forms use Bootstrap validation and no visible inline error sanitization issue.
- Dynamic report, answer, question, and taxonomy controls have confirmation dialogs for destructive actions.
- The `isAuthor` UI check can access `answer.author._id` without the same null guard in some templates, although server-side data is expected to be populated.
- The test suite's question fixture and admin middleware mock indicate weak browser/security test coverage.

### Recommendations

- Add null-safe template access consistently.
- Add confirmation and undo/audit records for administrative destructive operations.
- Add CSP-compatible form and script structure if inline handlers remain.
- Add keyboard, label, focus, and contrast checks to the admin dashboard and file upload forms.
- Replace fixed layout/demo assets with optimized production assets where possible.

## Updated Code Quality Audit

### Findings

- [controller/department.js](./controller/department.js) and [controller/question.js](./controller/question.js) contain long, mixed database/cloud operation functions.
- There are duplicate taxonomy resolution and merge helpers.
- Some commented-out authentication and email code remains active only in comments.
- `next` and async error handling are inconsistent in multiple functions.
- The test suite contains fixture and mock defects.
- Several imports are unused or duplicated.
- Destructive operations mix Cloudinary deletion, database mutation, flash messages, and redirects.

### Recommendations

- Preserve behavior while extracting shared cleanup and transaction helpers.
- Add standardized async error handling and remove stale OTP/commented implementations.
- Separate moderation, taxonomy, storage, and persistence responsibilities.
- Introduce integration tests for route authorization and ownership.

## Updated Dependencies Audit

Current `npm audit` summary:

- **Critical:** 1
- **High:** 2
- **Moderate:** 7
- **Low:** 0

Principal findings:

- `cross-spawn` Critical: upgrade/fixable through dependency resolution.
- Mongoose High: current resolved `9.12.1` is below the fixed `9.12.2`.
- `ws` High: current vulnerable range is resolved below `8.23.0`.
- Moderate: minimatch/ReDoS and glob escaping, ESLint/Nodemon tooling, semver ReDoS, MongoDB OIDC, protobufjs recursion/malformed input.
- `npm outdated` also shows Mongoose `9.13.6`, Cloudinary `2.12.1`, Express `5.3.0`, Brevo `6.5.0`, and Google GenAI `2.32.0` within the current major range.

Recommended order:

1. Fix `cross-spawn`, Mongoose, and `ws`.
2. Run `npm ls` to verify actual resolved versions.
3. Update ESLint/Nodemon/minimatch/semver/protobufjs and MongoDB in a separate compatibility batch.
4. Use integration smoke tests after each batch rather than a blanket fix.

## Updated Production Readiness Checklist

| Area | Status | Required before public deployment |
|---|---|---|
| Authentication | Partial | Fix verification policy, rate limits, account enumeration, and login failure handling |
| Authorization | Partial | Verify answer-question relationship and all ownership/admin checks |
| HTTPS | Not verified | Force HTTPS, set secure cookies, configure proxy trust |
| Environment variables | Partial | Keep `.env` ignored; document required names and rotation process |
| Sessions | Partial | Add secure/SameSite cookie, longer secret, and production session settings |
| Cookies | Not ready | Set `secure`, `sameSite`, and appropriate domain/path |
| Uploads | Good baseline | Add malware scanning for production, transaction cleanup, and AI/size quotas |
| Cloudinary | Partial | Reconcile database and asset cleanup in transactions |
| MongoDB | Partial | Add pagination, indexes, orphan checks, and transaction workflows |
| Validation | Partial | Expand report/AI/route relationship validation |
| Logging | Not ready | Remove provider/DB error detail exposure; add structured redaction |
| Error handling | Partial | Add generic 500 responses and server-side full logging |
| Rate limiting | Missing | Login, signup, upload, report, vote, and AI |
| Helmet | Missing | Add Helmet/CSP/HSTS/referrer policy |
| CORS | Not configured | Confirm same-origin-only API use or implement explicit allowlist |
| XSS | Low concrete risk | Retain EJS escaping and enforce URL schemes |
| CSRF | Missing | Add synchronizer tokens/origin protection |
| Injection | Partial | No direct `$where`/shell execution was found; retain strict ObjectId and schema validation |
| Deployment | Not verified | Test Vercel serverless startup and MongoDB connectivity |

## Updated Prioritized Fix List

### Critical

1. **Upgrade `cross-spawn` to a fixed resolution**
   - File: [package-lock.json](./package-lock.json)
   - Problem: Windows command/argument injection advisory.
   - Reason: A build or dev process may execute unsafe spawned commands.
   - Recommended fix: Resolve `cross-spawn >=7.1.1`, update lockfile, verify CI.
   - Estimated difficulty: Low.
   - Estimated risk: Low-to-medium compatibility risk.

### High

1. **Add CSRF protection**
   - File: [app.js](./app.js), state-changing routers
   - Problem: Authenticated unsafe methods have no CSRF token/origin protection.
   - Reason: Cross-site forms can perform state changes.
   - Recommended fix: Use CSRF middleware and embed tokens in every unsafe form.
   - Estimated difficulty: Medium.
   - Estimated risk: Medium.

2. **Secure session/cookie and HTTPS configuration**
   - File: [app.js](./app.js#L64-L79)
   - Problem: Missing secure/SameSite/trust proxy/HTTPS settings.
   - Recommended fix: Configure production cookie and proxy policy.
   - Estimated difficulty: Low.
   - Estimated risk: Low.

3. **Add rate limiting**
   - File: [routers/auth.js](./routers/auth.js), [routers/ai.js](./routers/ai.js), upload/report routes
   - Problem: No throttles exist.
   - Recommended fix: Add persistent per-IP/per-user limits.
   - Estimated difficulty: Medium.
   - Estimated risk: Low.

4. **Fix destructive subject deletion**
   - File: [controller/department.js](./controller/department.js#L378-L447)
   - Problem: Bulk deletion ignores UI/server reference guard.
   - Recommended fix: Require explicit empty-reference confirmation or block deletion.
   - Estimated difficulty: Medium.
   - Estimated risk: Medium.

5. **Fix answer relationship authorization**
   - File: [utils/middleware.js](./utils/middleware.js#L77-L97), [controller/answer.js](./controller/answer.js#L128-L150)
   - Problem: Answer ownership is checked without question relationship validation.
   - Recommended fix: Verify `answer.question` equals `id`.
   - Estimated difficulty: Low.
   - Estimated risk: Low.

6. **Upgrade Mongoose and `ws`**
   - Files: [package.json](./package.json), [package-lock.json](./package-lock.json)
   - Problem: Known field-disclosure and memory-exhaustion advisories.
   - Recommended fix: Upgrade to fixed Mongoose/MongoDB and `ws` resolutions.
   - Estimated difficulty: Medium.
   - Estimated risk: Medium.

---

# Remediation Status — 2026-12-24

The user then selected the highest-severity findings for remediation. The following fixes were applied while preserving the existing application architecture:

- Updated Mongoose to `9.13.6`, `cross-spawn` to `7.1.2`, and `ws` to `8.23.4`. Current `npm audit` reports **0 Critical**, **0 High**, and **6 Moderate** advisories.
- Added a session-backed CSRF token, same-origin validation, hidden form tokens, and CSRF headers for AI and vote JSON requests.
- Changed logout from a state-changing GET to POST and added a CSRF token.
- Enabled secure cookies in production, `sameSite: "lax"`, and proxy trust only in production.
- Added bounded in-memory rate limits for authentication, uploads, answers, reports, and AI requests.
- Added a server-side guard preventing subject deletion while questions reference the subject.
- Added answer/question relationship validation to the author middleware.
- Limited AI prompts to 4,000 characters and replaced provider error details with a generic 500 response.
- Fixed the two failing security-test fixtures/mocks.

## Post-Fix Validation

- `npm test`: 8 tests passed, 0 failed.
- JavaScript syntax check: no syntax errors found in project JavaScript outside `node_modules`.
- `git diff --check`: passed.
- `npm audit`: 0 Critical, 0 High, 6 Moderate, 0 Low.
- Remaining Moderate findings are in ESLint/Nodemon/minimatch, semver, and protobufjs tooling/transitive dependencies.

The remaining Moderate dependency advisories are not application-source findings and should be handled in a separate compatibility pass. Helmet/CSP, full email-verification behavior, and external deployment/production testing remain follow-up items.

## Helmet/CSP/HSTS Update — 2026-12-25

- Helmet 9 is registered as application middleware.
- CSP directives allow same-origin resources, jsDelivr, Google Fonts, Cloudinary, Unsplash, and Google profile images while blocking objects and restricting frames.
- Inline scripts/styles and inline event handlers remain allowed for compatibility; this is a current CSP limitation and is less strict than nonce-based CSP.
- HSTS is explicitly enabled only in `NODE_ENV=production` with a one-year max age, subdomain inclusion, and preload intent.
