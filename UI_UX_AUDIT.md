# QNotes UI/UX Audit

## Audit scope and method

This is the pre-change audit requested for QNotes. It covers the 18 EJS templates, shared layout and components, loaded application CSS and JavaScript, the currently unlinked taxonomy/design stylesheets, and the question-list controller's data loading behavior. The audit was static; it did not include a live browser/device pass.

No application source files were changed before this report. The initial EJS baseline compiled all 18 templates, and `git diff --check` completed without whitespace errors. The worktree already contained unrelated and in-progress changes, including backend files; those are outside this frontend audit.

## Findings

### UI and visual consistency

1. **Competing style layers and duplicated rules.** The shared layout loads `style.css`, `login.css`, `navStyle.css`, `home.css`, and `qnotes-editorial.css` on every page. Several older rules for authentication and the landing page overlap with later editorial overrides, creating avoidable cascade complexity. `style.css` also contains the invalid selector `.table hover tbody tr:hover`.
2. **The intended fonts are not loaded.** `qnotes-editorial.css` names Inter and Space Grotesk, but the layout does not provide either font; users receive system fallbacks.
3. **Icon font mismatch.** Several templates use Font Awesome classes, while the layout loads Bootstrap Icons only. Those icons are not guaranteed to render.
4. **Repository and taxonomy templates mix design systems.** `home.ejs`, department and subject pages, and the footer use `dp-*` and other kit-specific classes. `cyberpunk.css` and `taxonomy.css` are not linked by the layout, and some styles/tokens also come from the unlinked `public/assets/system.css`. As a result, these views have missing styles and unresolved custom properties.
5. **Taxonomy actions have no matching dialogs.** Department and subject pages render “Create” buttons targeting `#addDepartmentModal` / `#addSubjectModal`, but no elements with those IDs exist in the templates.
6. **Unverified claims are presented as live facts.** The landing page displays `12k+`, `40+`, `24/7`, `91%`, and “Updated today” without a data source. The footer claims “Database: Connected” and “Public Access Sandbox” as static status.
7. **Some copy does not match the implemented controls.** Landing-page text says search is by year, while the inspected question-list handler accepts tag, department, and subject filters. The detail page asks users to log in to contribute even when the contribution button is shown to an already logged-in user.
8. **Footer/social destinations are generic or mislabeled.** The LinkedIn link targets the generic LinkedIn homepage; the GitHub label links to a user profile rather than the QNotes repository.

### Responsive layout and Bootstrap usage

1. **Nonstandard utility classes are used as if Bootstrap provided them.** Examples include `w-lg-auto`, `w-sm-auto`, `form-control-md`, `btn-md`, `max-w-sm`, and fractional spacing utilities. Some depend on the globally loaded Tailwind browser runtime; others are not provided by either framework. In particular, account controls retain Bootstrap's `w-100` at desktop widths because `w-lg-auto` has no definition.
2. **Tailwind's browser runtime is loaded globally.** The layout includes `@tailwindcss/browser@4` on every page, although the project has no Tailwind build and the user selected Bootstrap/custom CSS with only targeted Tailwind use.
3. **Question detail uses an invalid Bootstrap grid nesting.** The solutions section places a `.container` directly inside a `.row` instead of a `.col-*`, which can create unexpected negative margins and widths.
4. **Some controls and content need narrower-screen handling.** The question-detail gallery uses non-focusable, fixed-size clickable `div`s; the vote row does not wrap; modal dialogs are not consistently scrollable; and the floating AI panel uses fixed offsets without safe-area spacing.
5. **Admin table content can be dense.** The dashboard wraps its report table, but action groups and long report context can still consume width on small screens. No live viewport pass has yet confirmed exact breakpoints or overflow behavior.
6. **Department/subject layouts lack their intended container and spacing styles.** Their `.section`, `.wrap`, `.grid`, and `--s-*` / `--p-*` conventions rely on styles that are not loaded; inline declarations referencing undefined variables do not provide the intended layout.

### Accessibility

1. **No skip link or skip target is present.** The editorial stylesheet already styles `.skip-link` and `#page-content`, but the shared layout currently includes neither.
2. **Nested main landmarks exist.** The layout wraps every view in `<main>`, while the home, question-detail, error, and root pages each add another `<main>`.
3. **Navigation state is incorrect.** Both navbar links are statically marked `aria-current="page"` on every route.
4. **Several thumbnails are mouse-only.** Question and answer gallery thumbnails use clickable `div`/`img` elements without keyboard semantics or pressed state.
5. **Image alternatives are missing or generic.** Listing and modal images use empty alt text; detail thumbnails use generic labels; profile images have only “Profile”.
6. **Some form labels and feedback need correction.** The contribution and report controls have labels without matching `for`/`id`; edit-answer labels are not programmatically connected. Required fields in create/edit forms do not consistently show a required marker, and some invalid-feedback text refers to the wrong field.
7. **Modal names are incomplete.** Per-question modals lack `aria-labelledby`; the report modal's reason label is not associated with its select.
8. **The AI widget lacks complete accessible naming/status behavior.** Its launcher and send controls are icon-only without accessible names, the prompt has no label, and chat updates have no live-region semantics.
9. **A “Remember me” checkbox is not submitted.** It has no `name`; wiring it would change the authentication payload, so it requires an auth decision and is not a frontend-only audit fix.
10. **New-window links lack consistent `rel` protections.** Several links using `target="_blank"` omit `rel="noopener noreferrer"`.
11. **Focus styling is generally present** in the editorial stylesheet, but the static audit cannot verify contrast or keyboard behavior in a rendered browser.

### Forms and existing-flow constraints

1. **Create/edit question forms use nonstandard size classes** and contain required fields whose visible required markers and validation messages are inconsistent. The validation attributes themselves are part of existing behavior and must not be changed.
2. **Edit file inputs set `value` attributes.** Browsers do not prepopulate file inputs; those attributes are ignored and misleading.
3. **The question-answer modal has a `type` attribute on a `<textarea>`**, which is invalid and has no effect.
4. **The verification-email view points to an inactive flow.** `/verify-email` is commented out in the auth router, and the view links back to `/register`, which was not found among the inspected active routes. Fixing this requires an authentication/route decision and is intentionally outside this frontend-only scope.
5. **No `/about` route was found.** The navbar's About link currently targets it. The visible link can be redirected to an existing page without adding or changing backend routes.

### Performance and code cleanup

1. **The question list renders a modal for every question.** The inspected controller loads and populates the full matching result set without pagination, and `home.ejs` emits a separate modal and its media for each item. This increases DOM size and image requests as the archive grows; pagination/controller changes are outside the allowed scope.
2. **Question/answer images have no lazy-loading or async-decoding hints.** Below-the-fold cards, modal images, and gallery thumbnails can be deferred.
3. **Page-wide styles and scripts are loaded even when not needed.** The shared layout loads auth/page styles globally; `script.js` binds upload-size listeners to page-specific file inputs without checking for their absence.
4. **AI chat output is inserted with `innerHTML`.** User prompts and server-provided answer/error strings are interpolated as markup; render these values as text nodes instead.
5. **Unreferenced frontend assets exist.** The `public/assets` collection and the standalone `cyberpunk.css` / `taxonomy.css` files are not included by the shared layout or referenced by the inspected templates/scripts. They were not removed during the audit because the asset collection may be intentionally retained for future use.
6. **The question list has no pagination UI.** The current handler also returns the complete matching collection; resolving this safely requires backend/controller changes, which are prohibited by the request.

## Constraints and disposition

The planned fixes are limited to templates, the shared frontend shell, frontend CSS/JavaScript, and this report. No routes, controllers, models, schemas, APIs, authentication, authorization, upload handling, validation rules, or application architecture will be changed. Findings that require those changes (notably the inactive verification flow and unpaginated data loading) will remain documented rather than being “fixed” by inventing backend behavior.

## Fixes applied

The static findings above were addressed within the allowed frontend scope:

- **Visual system:** loaded the intended fonts, removed the Tailwind browser runtime, replaced missing Font Awesome icons with Bootstrap Icons, and aligned the public pages with the existing Bootstrap/editorial styles. Removed unsupported numeric/live-status claims and rewrote copy that did not match the available UI.
- **Responsive layout:** replaced undocumented sizing utilities with Bootstrap classes or scoped responsive rules; corrected the question-detail grid; made modals scrollable; allowed vote/actions to wrap; and added narrow-screen handling for the navbar, AI widget, and image galleries.
- **Accessibility:** added the skip link and focusable main landmark; removed nested main landmarks and false current-page states; corrected heading/label associations; made gallery thumbnails keyboard-operable with pressed states; added modal names, table captions/scopes, image alternatives, decorative-icon hiding, and accessible AI status/error updates.
- **Forms and existing behavior:** clarified field labels and required indicators, corrected feedback associations, removed ineffective file-input `value` attributes and the invalid textarea `type`, and left validation constraints and submitted field names unchanged. The logged-out question-detail state now offers the existing login route before contribution.
- **Form submission feedback:** valid POST submissions now show a disabled submitting button, spinner, and accessible status through the existing shared validation script; GET search remains unchanged.
- **Performance and reliability:** deferred loading/decoding of below-the-fold images, guarded page-specific file input listeners, removed AI chat `innerHTML` rendering in favor of text nodes, and made request failures visible without changing the backend endpoint.
- **Cleanup:** removed the invalid `.table hover` selector and duplicated auth rules from `style.css`. Unlinked design-kit files and assets were retained because their future use is uncertain.

## File-level change log

| File | Why it changed / issue addressed |
| --- | --- |
| `views/LAYOUT/boilarplate.ejs` | Added metadata/fonts, skip navigation and a focusable main target; removed the Tailwind browser runtime; improved AI widget naming and live-region semantics. |
| `views/UI_COMPONENTS/navbar.ejs` | Replaced the unavailable About destination, removed false active states and missing icons, labeled search/account controls, and used a scoped responsive profile control. |
| `views/UI_COMPONENTS/footer.ejs` | Removed unsupported status claims, corrected the repository destination/copy, and hid decorative icons from assistive technology. |
| `views/UI_COMPONENTS/flash.ejs` | Replaced unavailable icon-font classes and removed unnecessary inline close-button positioning. |
| `views/UI_MAIN/rootRoute.ejs` | Removed unsupported metrics/status claims and nested main markup; aligned copy and links with existing archive flows. |
| `views/UI_MAIN/home.ejs` | Replaced unstyled kit classes, improved responsive cards/empty state and modal semantics, corrected headings, and deferred preview images. |
| `views/UI_MAIN/Department/department.ejs` | Replaced styles dependent on unlinked assets with Bootstrap/editorial structure and corrected the definition-list layout. |
| `views/UI_MAIN/Subjects/subjects.ejs` | Applied the same supported responsive structure and clarified subject navigation/empty state. |
| `views/UI_MAIN/questionView.ejs` | Fixed grid/landmark/heading structure; made galleries keyboard-operable; improved labels, modal behavior, responsive actions, and the logged-out contribution path. |
| `views/UI_MAIN/create_question.ejs` | Corrected visible labels/feedback and required indicators while preserving validation attributes and field names. |
| `views/UI_MAIN/edit_question.ejs` | Applied the same form-label/feedback cleanup and removed ignored file-input values without changing update behavior. |
| `views/UI_MAIN/login.ejs` | Replaced unavailable icons, corrected field labels and heading semantics, and preserved the existing authentication payload (including the unsubmitted Remember me control). |
| `views/UI_MAIN/signUp.ejs` | Replaced unavailable icons and improved field labels, required indicators, and heading semantics without changing submitted fields. |
| `views/UI_MAIN/completeProfile.ejs` | Improved responsive form layout, labels, and validation feedback associations without changing the profile fields. |
| `views/ADMIN/verifyEmail.ejs` | Added the missing input-label association and numeric/one-time-code input hints; the inactive route itself remains unchanged. |
| `views/UI_MAIN/error.ejs` | Removed the nested main landmark, corrected heading markup and recovery copy, and improved the responsive actions. |
| `views/ADMIN/dashboard.ejs` | Improved report-table accessibility and responsive reading; replaced unverified platform-health claims with accurate report-state copy. |
| `views/ADMIN/taxonomy.ejs` | Added accessible table captions/header scopes and improved section/form hierarchy. |
| `public/js/aiScript.js` | Rendered user/server text safely, added visible error messages and accessible loading state, and preserved the existing request endpoint/payload. |
| `public/js/script.js` | Guarded upload listeners on pages without file inputs and synchronized gallery thumbnail state with `aria-pressed`. |
| `public/js/boostrapValidation.js` | Preserved invalid-form handling and added accessible pending/disabled feedback for valid POST submissions without changing form fields. |
| `public/styles/qnotes-editorial.css` | Consolidated editorial colors/contrast and added responsive navbar, gallery, AI panel, focus, and reduced-motion behavior. |
| `public/style.css` | Removed the invalid table-hover selector and duplicated authentication rules. |
| `UI_UX_AUDIT.md` | Recorded this pre-change audit, fix dispositions, validation, and remaining constraints. |

## Validation and remaining constraints

- **Passed:** all 18 EJS templates compile; `node --check` passes for `public/js/aiScript.js` and `public/js/script.js`; `git diff --check` passes.
- The repository's `npm test` script is only a placeholder that exits with “no test specified”; no project test suite was available.
- No live browser/device or viewport test was run. The app is database-backed, and the static audit does not verify rendered behavior at every breakpoint. Responsive changes therefore need a browser pass against a configured local database before claiming complete device coverage.
- Pagination remains unresolved because the current list/controller behavior is unpaginated and changing it would require backend work.
- The verification form still targets an inactive route, and the “Remember me” checkbox remains unsubmitted; resolving either would require an authentication/route decision.
- Global CSS/JavaScript loading and uncertain unreferenced assets remain unchanged to avoid architecture changes or deleting potentially intentional user assets.
- The worktree contained pre-existing unrelated backend and configuration changes. This task did not modify routes, controllers, models, schemas, APIs, authentication/authorization, upload handling, validation rules, or application architecture.
