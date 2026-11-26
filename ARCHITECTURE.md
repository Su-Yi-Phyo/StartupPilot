# StartupPilot architecture

StartupPilot is a modular monolith: React calls the NestJS API, which owns authentication, project authorization, PostgreSQL persistence, and external AI access.

## Shared AI layer

Feature services use feature-owned clients (`EvaluationClient`, `CanvasGenerationClient`). These define the prompt, structured response schema, and validator, and depend on the abstract `AiProvider` contract. `AiModule` binds that contract to `HttpAiProvider` using Nest dependency injection.

The HTTP implementation supports the configured gateway and direct Gemini protocol. It owns credentials, request construction, provider response parsing, a shared 45-second deadline, a 128 KiB response limit, redirect rejection, and sanitized errors. Schema or JSON failures allow one retry within the original deadline. Transport failures and provider HTTP errors are not retried. No credentials or raw provider errors are returned to the browser.

Feature modules own project access checks, per-project cooldowns, context selection, scoring, persistence, and user review rules. AI infrastructure imports no business feature modules. Generation of canvas suggestions does not persist them; users explicitly apply selected sections using optimistic version checks. Evaluation history retains model metadata for traceability while the UI displays project names.

Existing configuration variables and endpoints remain unchanged. Provider/model selection is server-side; adding an unrelated provider requires a new implementation and configuration support, not changes to feature services. There is no RAG pipeline: saved project information is supplied directly as context.

## Current limits

Cooldowns are process-local, so multiple backend instances would require a shared limiter. AI calls are synchronous requests; durable jobs can be added when workloads require them. AI conclusions are planning hypotheses, not independently verified market research.

## Verification

Idea validation starts only when the user clicks Analyze; its UI has no separate processing checkbox. The request still explicitly acknowledges external processing in the API body, and external AI processing is described in the privacy notice. Waiting uses an indeterminate skeleton and rotating educational tips, without simulated stages, percentages or a completion countdown. A longer-wait message appears only after 25 elapsed seconds. Saved evaluations show date/time rather than provider/model identifiers; model metadata remains stored for internal traceability. Results lead with scores, strengths/weaknesses and numbered suggestions, with detailed score reasoning expandable.

Validation visualizations use SVG with no new chart dependency. The five-dimension radar uses a shared 0–20 scale and includes exact text scores. Selecting an older result overlays the actual latest evaluation and exposes numeric deltas, saved reasoning, and submitted-brief comparison. The history endpoint returns at most 200 recent score-only points in chronological order, the first score across the full history, and the actual latest full evaluation. Older records remain available through paginated history and an owner/project-scoped detail endpoint. Chart points support click and keyboard selection; charts never generate or rewrite evaluations. A single evaluation is displayed as a point without an invented trend. Score changes reflect assessments of briefs, not proven business outcomes.

New evaluation prompt/schema version 2 adds opportunities and threats for an explicit SWOT grid; strengths and weaknesses describe internal factors, opportunities and threats are potential external factors. The provider must return these fields for new generations. Existing JSONB records are retained unchanged, and the UI labels missing legacy SWOT sections rather than fabricating them or spending credit on automatic backfills.

Backend tests cover HTTP transport failures, timeout and response limits, strict feature schemas, retry behavior, authorization, consent, saved evaluation history, and selective versioned canvas application. Test provider calls are mocked to avoid consuming API credit.

## Project overview and retired competitor feature

The overview endpoint aggregates saved evaluations, canvas content, financial scenarios, feature counts/statuses/RICE estimates, milestones, and saved planning notes after project ownership checks. Planning completeness uses five equal 20% steps: an evaluation matching the current brief, all nine canvas sections filled, a saved financial scenario, at least one feature with all saved features scored using RICE, and at least one saved roadmap milestone. Financial profitability and RICE score magnitude do not affect completeness. Drafts and previews do not count. Next-step guidance selects the first incomplete step, or implementation tracking after all five are recorded. Adding an unscored feature or changing the brief can reduce completeness.

Dashboard and project overview use the same endpoint and rules. Dashboard planning includes its own paginated project picker, so projects without evaluations and older projects remain accessible. Each selection fetches only its owned overview, with cancellation to prevent late responses from showing another project's results. Viewing and refreshing planning never calls AI. Planning completion is separate from feature completion and business viability. Activity includes the latest saved financial scenario and is derived from recent stored records, not a full audit trail. Evaluations of older briefs are flagged as stale.

Competitor analysis has been removed from the active frontend and backend routes. Its historical entity/schema and migration remain solely to preserve existing stored data and migration consistency; no new analyses can be requested.

## AI-assisted MVP planning

MVP planning uses the shared AI provider through its feature-owned MvpPlanClient. It supplies the saved brief, saved business model, latest evaluation with its source brief, saved financial assumptions and calculated results when available, and up to 100 existing features including their user-entered RICE criteria. Larger plans remain manually editable. Generation is a draft-only operation with external-processing acknowledgement and a 60-second process-local cooldown.

Users edit goal, journey, feature scope/priorities/rationale/acceptance criteria, exclusions, and proposed pilot success criteria. Applying a reviewed plan atomically saves the notes and adds selected features as To Do, preserving existing features. A per-project PostgreSQL transaction advisory lock and optimistic plan version prevent concurrent application or stale retries from adding features twice. Case-insensitive exact title duplicates are skipped; semantic overlap still requires user review. Existing manual CRUD and roadmap assignments remain unchanged. Saved plan notes describe the reviewed scope; actual completion comes from feature statuses. No dates or duration estimates are generated here.

## AI-assisted roadmap planning

RoadmapPlanClient uses the shared AI provider. Context includes the brief, reviewed MVP notes, unassigned saved features with RICE estimates when available, and existing milestones. Estimates may inform sequencing but cannot override essential work or establish delivery dates without capacity. Plans support up to 100 features and 100 milestones. Generated feature IDs must exactly cover the available set once; invented IDs, duplicate assignments, and AI-generated dates are rejected. Users set optional dates, review sequence and assignments, and select milestones to add. This is a suggested build order, not an enforced dependency graph or capacity-based schedule.

## Financial scenarios and feature prioritization

Financial scenarios live under the Business Model page. Authenticated, owner-scoped GET, PUT and POST preview endpoints expose saved assumptions and deterministic backend results. Preview never persists data or calls AI. PUT uses optimistic versions, including a unique-project constraint on the first save. Validated amounts are converted to whole cents for arithmetic; bounds keep intermediate products within safe integer precision. Zero revenue, non-positive contribution and non-positive profit produce explicit null states for undefined ratios. Currency labels do not perform conversion. Results are operating estimates under constant monthly assumptions, excluding tax, financing and cash-flow timing.

MVP features optionally store RICE estimates as nullable JSON: customers reached per quarter, discrete impact, confidence percentage and positive person-month effort. Server-calculated scores are reach × impact × confidence / 100 / effort, rounded to two decimals. The optional rice list sort ranks the whole owned project before pagination, with unscored features last and stable date/ID ties. Scores never change manual priority, status or roadmap assignment. AI-created features remain unscored until the user enters estimates. Clearing criteria preserves the rest of the feature. These estimates are planning assumptions, not evidence of demand or business viability.

Applying a plan atomically saves reviewed notes and creates selected To Do milestones. Optimistic plan versions prevent duplicate retries. A shared per-project transaction advisory lock serializes AI applications with manual milestone creation and updates. Feature row locks prevent deleted references during application; all feature IDs are checked against the owning project. Existing titles or selected assignments cause a conflict instead of overwriting or silently moving work. Dates determine display order; sort_order preserves applied sequence among equally dated or undated milestones. Manual editing of milestones remains the source of actual dates, assignments, and progress.

## Dashboard evaluation insights

Project summary includes the 50 newest saved evaluations across the owner's non-deleted projects. Only score, date, project identity, stale-brief flag, and saved recommendations are returned. The UI groups runs by project and shows only that project's latest recommendations. A single score is shown without an invented trend. Chart spacing represents run order rather than elapsed time. Viewing or refreshing insights never calls the AI provider.

## Email confirmation codes

Sign-in offers an optional Remember me control that persists only the normalized email address in local browser storage after a successful login. Unchecking it clears that preference immediately. Password autofill is delegated to the browser password manager through username/current-password autocomplete fields; the app never persists readable passwords or access tokens. Manual logout opens a native modal confirmation shared by all workspace pages; cancellation or Escape preserves the session. Automatic session expiry continues to sign out immediately.

New password registrations require confirmation by default. Existing verified accounts remain valid. Pending users cannot log in until they enter the emailed six-digit code on the dedicated confirmation page. Codes expire in 10 minutes; only a keyed HMAC (bound to email, with the server JWT secret) is stored, never plaintext. A persistent attempt counter permits five guesses. Row-level locking serializes confirmations and preserves failed-attempt increments; codes are single-use. Resend replaces the old code, resets attempts, and is limited to once per minute per account in addition to route/IP throttling. Generic resend and invalid-code responses avoid exposing account state. Codes are sent only in the email and verification POST body, not URLs. The UI retains only the pending email and resend timestamp in session storage; passwords, codes and access tokens are not persisted there.

Nodemailer sends through the fixed smtp.gmail.com endpoint on port 465 with TLS certificate verification enabled. Configure GMAIL_USER and GMAIL_APP_PASSWORD in the ignored root .env, then recreate the backend container. Use an app password, never the normal Google account password; Google requires 2-Step Verification for app passwords. SMTP credentials stay server-side. Connections have bounded timeouts and SMTP errors are replaced with a safe message. No Resend account or API key is required. Missing delivery configuration blocks new registrations rather than creating unverified sessions. A failed send after persistence returns a pending-registration response with verificationEmailSent false, allowing the user to request another code. Test delivery is mocked and consumes no email credit. Google sign-in routes, frontend controls, SDK and dependency have been removed. Historical identity columns remain to preserve database records.
