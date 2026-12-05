# COLLABLAB — End-to-End Development Phases & Execution Plan

**Product:** CollabLab — *Collaborate. Build. Grow.*  
**Stack:** Next.js `16.5.0` (App Router, `src/` layout, JavaScript/JSX only — **no TypeScript**), React `19.3.1`, Tailwind CSS `4.3.3`, Lucide React, Supabase (PostgreSQL, Auth, Storage, selective Realtime), Vercel.  
**Source of Truth:** [prd.md](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/collablab/prd.md) · [database.md](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/collablab/database.md) · [instructions.md](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/collablab/instructions.md)

---

## Process Overview (How Every Feature Is Built)

Every phase and feature follows the mandatory 8-step engineering cycle from [instructions.md](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/collablab/instructions.md):

1. **Understand** — Map the full user flow, roles (`Visitor`, `Registered User`, `Project Owner`, `Project Member`), and PRD rules.
2. **Plan** — Define routes, components, tables, `SECURITY DEFINER` RPCs, RLS policies, Zod/JS validations, and edge cases.
3. **Design** — Sketch responsive UI layout, states (`loading`, `empty`, `error`, `success`), and design tokens (`#7F5AF0` primary, `#FFFFFF` / `#F8F9FC` surfaces, `#191B23` text).
4. **Implement** — Build database migrations/RPCs first, then server/client services and modular `.js` / `.jsx` components.
5. **Integrate** — Wire Supabase SSR/browser clients, Storage signed URLs, and server-side algorithms.
6. **Test** — Verify happy paths, invalid inputs, concurrency/transaction rules, and unauthorized RLS access.
7. **Review** — Audit for duplicated logic, security leaks (no service-role key, no private workspace leakage), and responsive behavior.
8. **Report** — Document changed files, DB updates, test results, and readiness before advancing.

### Non-Negotiable Guardrails Across All Phases
* **JavaScript Only:** `.js` and `.jsx` files only; zero `.ts`/`.tsx` files or TypeScript syntax.
* **Database-First Security:** Enforce permissions, role capacity, task completion gates, verified experience generation, activity logs, and messaging privacy/blocks in PostgreSQL + RLS + Storage policies.
* **Strict PRD Scope:** Do **not** build GitHub OAuth/sync, external AI APIs, auto task assignment, `admin`/`manager` project roles, task comments, completion trend charts, priority charts, analytics exports, payments, video calls, or public user ratings.

---

## Target Application Folder Structure (`src/` Layout)

Aligned with the initialized Next.js project (`jsconfig.json` maps `@/*` → `./src/*`):

```text
collablab/
├── supabase/
│   ├── migrations/
│   │   ├── 001_core_schema.sql
│   │   ├── 002_indexes_helpers.sql
│   │   ├── 003_project_recruitment.sql
│   │   ├── 004_task_completion.sql
│   │   ├── 005_rls_policies.sql
│   │   ├── 006_storage.sql
│   │   ├── 007_prd_alignment_and_hardening.sql
│   │   ├── 008_task_management_rpcs.sql
│   │   └── 009_social_messaging_rpcs.sql
│   └── seed.sql
├── docs/
│   └── algorithms/                  # Academic docs, formulas, pseudocode, flowcharts & evaluation results
├── src/
│   ├── app/
│   │   ├── (public)/                # Landing page, public project details, public profiles
│   │   ├── (auth)/                  # Login, register, forgot-password, reset-password, auth callback
│   │   ├── (app)/                   # Authenticated shell (discover, dashboard, projects, messages, notifications, settings)
│   │   ├── layout.js
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/                      # Button, Input, Select, Modal, Dialog, Badge, Card, Toast, Skeleton, EmptyState
│   │   ├── layout/                  # Navbar, Sidebar, MobileNav, AppShell
│   │   ├── profile/                 # ProfileForm, SkillManager, AvatarUploader, VerifiedExperienceList
│   │   ├── projects/                # ProjectCard, ProjectForm, RoleEditor, RecruitmentQueue, WorkspaceTabs
│   │   ├── tasks/                   # KanbanBoard, TaskCard, TaskModal, SubmissionReviewPanel, ActivityTimeline
│   │   ├── analytics/               # HealthScoreCard, RiskIndicators, WorkloadBreakdown
│   │   ├── chat/                    # ConversationList, MessageThread, MentionInput, BlockControls
│   │   └── shared/                  # ErrorBoundary, Pagination, ConfirmDialog
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.js            # Browser Supabase client (anon key only)
│   │   │   ├── server.js            # Server Component / Route Handler / Action SSR client (cookie session)
│   │   │   └── middleware.js        # Session refresh & protected route helper
│   │   ├── algorithms/
│   │   │   ├── taskRecommendation.js
│   │   │   ├── projectRecommendation.js
│   │   │   └── projectHealth.js
│   │   ├── services/                # Domain data-access helpers (profiles, projects, tasks, messaging, etc.)
│   │   ├── validations/             # Reusable input/file validation schemas & helpers
│   │   └── utils/                   # Formatting, text preprocessing/TF-IDF helpers, slugify, cn
│   ├── hooks/                       # Client hooks (useRealtimeMessages, useNotifications, useToast)
│   └── proxy.js / middleware.js     # Next.js route protection & Supabase session refresh
├── public/
├── .env.local                       # NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (never service role)
├── next.config.mjs
├── package.json
├── prd.md
├── database.md
├── instructions.md
└── phases.md
```

---

## Phase 0 — Project Audit, Architecture & Database Hardening

**Status:** In Progress (Audit Complete; awaiting approval before coding)  
**PRD Mapping:** Pre-implementation audit ([instructions.md §27](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/collablab/instructions.md#L999-L1028))

### 0.1 Observed Repository State
* **Existing App:** Clean Next.js `16.5.0` scaffold in `src/app/` with React `19.3.1`, React Compiler (`reactCompiler: true`), Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`), ESLint `^10`, and `Geist` / `Geist_Mono` fonts loaded in `src/app/layout.js`.
* **Missing Packages:** `@supabase/supabase-js`, `@supabase/ssr`, and `lucide-react` are not yet installed.
* **Config & Styling Gaps:**
  * `src/app/globals.css` currently includes a dark-mode media query override and `Arial` body font; must be updated to the CollabLab light-mode design system (`#FFFFFF`, `#F8F9FC`, `#7F5AF0`, `#6B46E5`, `#191B23`, `#717784`, `#E8E9EF`, `#E9E5FF`) and Geist/Inter typography.
  * `next.config.mjs` currently sets `cacheComponents: true` and `partialPrefetching: true` — dynamic authenticated/RLS server pages must carefully isolate per-request cookie reads (`cookies()`) or evaluate whether `cacheComponents` should be disabled/scoped so private workspace data is never cached across users.
* **Missing Backend Setup:** `supabase/migrations/` and `.env.local` have not been created or applied to a Supabase project yet.

### 0.2 Database Audit & Required Hardening Migrations
Before frontend feature work begins, finalize and run Migrations `001–006` from [database.md](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/collablab/database.md) **plus** the following hardening & PRD alignment migrations:

1. **Migration 007 (`007_prd_alignment_and_hardening.sql`):**
   * `grant execute on function public.is_project_member(uuid), public.is_project_owner(uuid) to anon;` (required so unauthenticated visitors can evaluate public project RLS policies).
   * Align `projects.status` to PRD (`'open'`, `'in_progress'`, `'completed'`, `'archived'`) and add `start_date`, `target_completion_date`.
   * Update `submit_join_request` to allow `'open'` and `'in_progress'` projects and require non-empty `p_resume_path`.
   * Add `category` to `public.skills` and create `public.project_role_skills` (`required` vs `preferred`).
   * Add `after insert on auth.users` trigger to initialize `public.profiles` + `public.user_preferences`.
   * Add `"Owner creates project roles"` insert policy (`is_project_owner(project_id)`).
   * Narrow column-level `UPDATE` grants on `tasks` (`title, description, priority, deadline` — protecting `status`) and `notifications` (`is_read` only).
   * Add `withdraw_join_request(p_request_id)` RPC and revoke broad row update on `join_requests`.
   * Add unique partial index on `connections` across `(least(requester_id, addressee_id), greatest(requester_id, addressee_id)) where status in ('pending', 'accepted')`.
   * Add unique partial index `one_chat_per_project` on `conversations(project_id) where type = 'project'`.
2. **Migration 008 (`008_task_management_rpcs.sql`):**
   * Controlled RPCs for owner task creation, status transitions (non-`done` workflow transitions vs. owner-approval `done` transition), `assign_task_member` / `unassign_task_member` (validating active membership and blocking removal of already-approved assignees), and automatic `task_activity` triggers (create, status, priority, deadline, assign/unassign).
3. **Migration 009 (`009_social_messaging_rpcs.sql`):**
   * Controlled RPCs for connections (send, accept, reject, cancel with notification preference checks), user blocking, direct conversation creation (enforcing `message_privacy` + bidirectional `user_blocks`), project chat auto-membership sync, and `send_message` / `edit_message` / `soft_delete_message` with `@mention` notification dispatch.

### 0.3 Exit Criteria
* Architecture, folder structure, and `cacheComponents`/auth strategy approved.
* Migrations `001–009` + seed data executed cleanly in Supabase.
* Verified RLS/Storage isolation tests pass for anonymous, non-member, member, and owner roles.

---

## Phase 1 — Foundation, Design System & Authentication

**Maps to:** PRD §3.1, §20 · Instructions Phase 1

### Deliverables
* **Dependencies & Config:** Install `@supabase/supabase-js`, `@supabase/ssr`, `lucide-react`; configure `.env.local` and `next.config.mjs` (remote image domains for Supabase Storage).
* **Design System & UI Kit (`src/app/globals.css`, `src/components/ui/`):**
  * Light-mode CSS variables and Tailwind theme tokens (`#7F5AF0` primary, `#6B46E5` hover, `#FFFFFF`, `#F8F9FC`, `#191B23`, `#717784`, `#E8E9EF`, `#E9E5FF`, semantic success/warning/error).
  * Reusable components: `Button`, `Input`, `Textarea`, `Select`, `Badge`, `Card`, `Modal`/`Dialog`, `Toast`, `Skeleton`, `EmptyState`, `Avatar`.
* **Supabase Plumbing (`src/lib/supabase/`):**
  * `client.js` (browser client), `server.js` (cookie-aware SSR client), and session-refresh middleware/proxy protecting `/dashboard`, `/projects/new`, `/projects/[slug]/workspace`, `/messages`, `/notifications`, `/settings`, and `/profile/edit`.
* **Application Shell (`src/components/layout/`):**
  * Responsive top navigation (public vs. authenticated state), collapsible/mobile drawer navigation, unread notification & message badges (wired in later phases).
* **Authentication Flows (`src/app/(auth)/`):**
  * `/register`, `/login`, `/forgot-password`, `/reset-password`, `/auth/callback`, and logout action.
  * Automatic `profiles` + `user_preferences` creation on registration.

### Verification & Exit Criteria
* Register, log in, refresh session, reset password, and log out with real Supabase Auth.
* Unauthenticated access to protected routes redirects cleanly to `/login`.
* Zero service-role keys anywhere in client bundles or repo.

---

## Phase 2 — User Profiles, Self-Declared Skills & Public Profiles

**Maps to:** PRD §3.2–3.4, §10 (skill separation) · Instructions Phase 2

### Deliverables
* **Profile Management (`src/app/(app)/profile/edit/`):**
  * Edit `username` (uniqueness validated), `full_name`, `headline`, `bio`, `location`, `github_url` (plain URL only), `portfolio_url`, `website_url`, and `visibility` (`public` / `private`).
  * Avatar upload to public `avatars` Storage bucket (`avatars/<user-id>/...`) with client & server MIME/size validation.
* **Skills Management (`src/components/profile/SkillManager.jsx`):**
  * Search/select from `skills` catalog (with category) and add/update/remove `profile_skills` with proficiency (`beginner`, `intermediate`, `advanced`, `expert`).
  * Clearly label as **Self-Declared Skills**—completely separate from **Verified Experience**.
* **Public Profile Page (`src/app/(public)/profile/[username]/page.jsx`):**
  * Displays permitted info when `visibility = 'public'` (or when viewed by the owner): avatar, name, username, headline, bio, location, links, declared skills, and **public verified experience** (`member_experiences` + `experience_skills`).
  * Returns a clean `404` / private-profile notice without leaking data when `visibility = 'private'` to other viewers.

### Verification & Exit Criteria
* Private profile returns no profile, skill, or experience data to another user or anonymous visitor.
* Updating avatar replaces/displays image from Supabase Storage cleanly on mobile and desktop.

---

## Phase 3 — Public Homepage, Project Creation & Discovery

**Maps to:** PRD §4, §5.1, §6.1–6.4 · Instructions Phase 3

### Deliverables
* **Public Homepage (`src/app/(public)/page.jsx`):**
  * Required 9 sections: Navbar, Hero, Product Introduction, How CollabLab Works, Discover Projects Preview, Collaboration Features, Experience & Recommendations overview, CTA, and Footer.
  * Visitors can browse public projects without logging in; primary CTAs (`Get Started`, `Sign In`, `Explore Projects`).
* **Project Creation & Editing (`src/app/(app)/projects/new/`, `src/app/(app)/projects/[slug]/edit/`):**
  * Transactional creation flow: title, slug, short/full description, category, cover image upload (`project-covers` bucket), visibility (`public`/`private`), status (`open`, `in_progress`, `completed`, `archived`), repository URL, demo URL, `start_date`, `target_completion_date`, and initial `project_roles` (each with title, description, `openings` defaulting to `1`, `is_open`, required & preferred skills).
  * Automatically creates owner membership (`membership_type = 'owner'`) and the project's group conversation.
  * Owner role editor calling `update_project_role` (prevents `openings < active filled members`).
* **Project Discovery (`src/app/(app)/discover/` & public `/explore`):**
  * Search by title/description, filter by category, required skills, and project status, plus pagination.
  * Strictly excludes `private` projects from public discovery.
* **Public Project Details (`src/app/(public)/projects/[slug]/page.jsx`):**
  * Shows public project metadata, cover, links, active team roster with role titles, and `project_role_availability` (`available > 0` and `is_open = true`).
  * Never queries or exposes tasks, workspace activity, chat, analytics, or CVs.

### Verification & Exit Criteria
* Logged-out visitor sees public homepage & public project details, and gets zero access to private projects or workspace records.
* Owner cannot lower role openings below current active members; filled roles vanish from available openings.

---

## Phase 4 — Role-Based Recruitment & Applications

**Maps to:** PRD §6.4, §7.1–7.5 · Instructions Phase 4

### Deliverables
* **Application Submission (`src/components/projects/ApplyModal.jsx`):**
  * Select from open roles with `available > 0`, write cover letter, upload private CV (`join-documents/<project-id>/<user-id>/...`), and optional portfolio URL.
  * Calls `submit_join_request` RPC; blocks owners from applying to own project, existing members, and duplicate pending applications.
* **Applicant Dashboard ("My Applications"):**
  * View application statuses (`pending`, `approved`, `rejected`, `withdrawn`), withdraw a pending request via `withdraw_join_request` RPC, and reapply if previously rejected and openings remain.
* **Owner Recruitment Queue (`src/app/(app)/projects/[slug]/workspace/applications/`):**
  * Lists pending/past applications for the project owner only.
  * Short-lived signed URL generation on server for reading private CVs (never public URLs; non-owner members cannot view CVs).
  * Approve (`approve_join_request` — atomic `FOR UPDATE` capacity check + membership insert + applicant notification) or Reject (`reject_join_request` — **no applicant notification**).

### Verification & Exit Criteria
* Concurrent approval attempts on the final opening allow only one approval; the second fails cleanly.
* Rejection creates zero notifications and restores the user's ability to apply again.
* Non-owner members and outsiders cannot read any applicant's CV via Storage URLs.

---

## Phase 5 — Project Workspace, Kanban Tasks, Submissions & Verified Experience

**Maps to:** PRD §8, §9, §10 · Instructions Phase 5

### Deliverables
* **Protected Workspace Layout (`src/app/(app)/projects/[slug]/workspace/`):**
  * Tabs: **Overview**, **Tasks**, **Project Chat** (wired in Phase 7), **Analytics** (wired in Phase 7), plus Owner-only **Applications** & **Settings**.
  * Server-side membership gate + RLS ensure non-members receive `403`/`404` even if navigating directly by URL.
* **Workspace Overview & Team Roster:**
  * Displays full project metadata, dates, owner, team members with project roles, total team size, and owner controls to remove members / leave project (automatically restoring role availability when a member leaves/is removed).
* **Kanban Task Board (`src/components/tasks/`):**
  * 4 columns: `To Do` (`todo`), `In Progress` (`in_progress`), `Review` (`review`), `Done` (`done`).
  * Owner creates/edits tasks (title, description, required skills, priority `low`/`medium`/`high`/`urgent`, deadline) and assigns **one or multiple active project members** (no duplicate assignees; system never auto-assigns).
  * **No task comments feature** (strict PRD exclusion).
* **Multi-Assignee Completion & Review Workflow:**
  * Each assigned member submits their own completion note via `submit_task_completion`.
  * Owner approves or rejects each member's submission individually via `review_task_completion`.
  * Rejected members can edit and resubmit; task becomes `done` **only** when every current assignee is `approved`.
  * Cannot remove an assignee who already has an `approved` submission.
* **Immutable Task Activity History & Verified Experience:**
  * Chronological activity timeline in Task Details generated solely by DB triggers/RPCs (`task_created`, status/priority/deadline changes, assignee added/removed, completion submitted/approved/rejected).
  * Approving a submission writes `member_experiences` + `experience_skills`, immediately visible on the member's profile (respecting profile visibility).

### Verification & Exit Criteria
* Multi-assignee task remains in `review`/`in_progress` when 1 of 2 assignees is approved, and flips to `done` only when both are approved.
* `member_experiences` and `task_activity` reject any direct client `INSERT`/`UPDATE`/`DELETE`.

---

## Phase 6 — Custom JavaScript Algorithms & Academic Evaluation

**Maps to:** PRD §5.2, §9.3, §11.1, §18 · Instructions Phase 6

### Deliverables
All three algorithms implemented in pure, well-documented server-side JavaScript (zero AI API calls) with unit tests and evaluation datasets:

1. **Algorithm 1 — Experience-Based Task Member Recommendation (`src/lib/algorithms/taskRecommendation.js`):**
   * Formula: $\text{Score} = (\text{Skill Match} \times 0.50) + (\text{Relevant Experience} \times 0.30) + (\text{Completion Reliability} \times 0.20)$, scaled `0–100`.
   * Uses tokenization, stop-word removal, TF-IDF, and cosine similarity over task title/description vs. verified experience snapshots, plus neutral baseline handling for members with limited completion history.
   * Integrated into the Task Creation/Assignment modal right after entering task title & required skills, returning ranked active members with human-readable explanations.
2. **Algorithm 2 — Project Recommendation (`src/lib/algorithms/projectRecommendation.js`):**
   * Formula: $\text{Project Match} = (\text{Skill Similarity} \times 0.50) + (\text{Interest Match} \times 0.30) + (\text{Bio Relevance} \times 0.20)$, normalized `0–100`.
   * Filters strictly to eligible public, non-archived projects the user hasn't joined/owned; powers the "Recommended for You" feed on Discover.
3. **Algorithm 3 — Project Health & Risk Detection (`src/lib/algorithms/projectHealth.js`):**
   * Formula: $\text{Risk} = (\text{Overdue} \times 0.35) + (\text{Stalled} \times 0.25) + (\text{Review Delays} \times 0.20) + (\text{Workload Imbalance} \times 0.20)$, normalized `0–100` (`0–30` Healthy, `31–60` Needs Attention, `61–80` High Risk, `81–100` Critical).
   * Returns risk score, category, clear per-indicator explanations, and actionable suggestions.
4. **Academic Documentation & Evaluation Suite (`docs/algorithms/` + test scripts):**
   * Problem definition, objective, inputs/outputs, mathematical formulas, pseudocode, Mermaid flowcharts, complexity analysis, sample test datasets, and documented evaluation results.

### Verification & Exit Criteria
* Automated test suite passes deterministic edge-case tests (cold-start members, private/archived project exclusion, overdue vs. healthy project datasets).

---

## Phase 7 — Analytics, Connections, Messaging, Notifications, Saved Projects & Settings

**Maps to:** PRD §11–17 · Instructions Phase 7

### Deliverables
1. **Project Analytics (`src/app/(app)/projects/[slug]/workspace/analytics/`):**
   * Displays: total, completed, pending (`todo`), in-progress, awaiting review, and overdue task counts; active team members; workload per member; and Algorithm 3 health score, risk indicators, and suggested actions.
   * **Strictly excludes** completion trend charts, priority charts, and report exports.
2. **Connections (`src/app/(app)/network/`):**
   * Browse public users, send connection requests, accept/reject incoming requests, cancel sent requests, view accepted connections. Enforces no self-requests or duplicate/inverse pending requests.
3. **Direct Messaging & Project Group Chat (`src/app/(app)/messages/` & workspace Chat tab):**
   * Built on the shared `conversations` / `conversation_members` / `messages` / `message_mentions` architecture.
   * **Direct Messages:** Enforces recipient `message_privacy` (`everyone`, `connections`, `nobody`) and bidirectional `user_blocks` inside DB RPCs + RLS.
   * **Project Group Chat:** Accessible only to active project members; supports `@mentions` autocomplete and mention notifications.
   * Supports reply-to, message editing, soft-deletion, unread counts (`last_read_at`), and selective Supabase Realtime subscriptions.
4. **Central Notification Center (`src/app/(app)/notifications/` & Navbar popover):**
   * Covers all 10 PRD events (application received/approved, task assigned/submitted/approved/rejected, connection request/accepted, new message, project `@mention`), excluding application rejections.
   * Respects `user_preferences` flags; supports mark-as-read (`is_read` column grant) and deep-links to target entity.
5. **Saved Projects & Settings (`src/app/(app)/saved/`, `src/app/(app)/settings/`):**
   * Bookmark/unbookmark projects (`saved_projects`), list saved projects, and manage profile visibility, DM privacy, notification preferences, and account settings (including blocked users list).

### Verification & Exit Criteria
* Blocked users and `nobody` / non-connection DM attempts fail at the database RPC level even when invoked directly.
* `@mentions` in project chat insert `message_mentions` and notify only active members (respecting preferences).
* Notifications never emit on application rejection.

---

## Phase 8 — Security Audit, End-to-End Testing, Performance & Deployment

**Maps to:** PRD §20–21 · Instructions Phase 8

### Deliverables
* **Full Security & RLS Audit:**
  * Test every table, RPC, column grant, and Storage bucket across all 6 personas: Anonymous Visitor, Authenticated Non-Member, Applicant, Active Member, Project Owner, and Blocked User.
  * Verify `next build` succeeds with zero client-exposed secrets and clean ESLint output.
* **Functional & Transaction Regression Testing:**
  * Execute the full 19-case Database Test Matrix ([database.md §14](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/collablab/database.md#L2043-L2067)) and all 26 PRD Acceptance Criteria ([prd.md §21](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L904-L934)).
* **Responsive & UX QA:**
  * Verify desktop, laptop, tablet, and mobile layouts; confirm loading skeletons, empty states, error boundaries, and toast feedback across all routes.
* **Performance & Production Deployment:**
  * Verify pagination, indexed queries (`EXPLAIN ANALYZE` on discovery/task/message queries), and selective Realtime cleanup on unmount.
  * Configure production environment variables on **Vercel** + hosted **Supabase**, run production migrations, deploy, smoke-test live flows, and finalize `README.md` + academic documentation.

---

## Critical Decisions Requiring Approval Before Starting Phase 1

Per [instructions.md §27](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/collablab/instructions.md#L1014-L1026), please confirm these technical decisions before we begin Phase 1 implementation:

1. **`next.config.mjs` `cacheComponents: true`:** Next.js 16's `cacheComponents` flag enforces strict dynamic/static boundaries around `cookies()` used by Supabase SSR auth. Should we keep `cacheComponents: true` (wrapping authenticated dynamic sections in `<Suspense>`) or disable it for predictable dynamic SSR behavior across authenticated routes?
2. **Project Status Values (`007_prd_alignment_and_hardening.sql`):** Confirm updating `projects.status` from `('active', 'completed', 'archived')` in starter SQL to `('open', 'in_progress', 'completed', 'archived')` to match [prd.md §6.3](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L313-L322) verbatim.
3. **Mandatory CV on Application:** Confirm whether `resume_path` should be strictly required (`NOT NULL` / non-empty check) inside `submit_join_request` per [prd.md §7.1](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L372).
4. **Canonical Project Root:** There is a nested folder `collablab/collablab/` containing the Next.js app + Git repo, while `prd.md` and `database.md` also exist one level up. Confirm that `c:\Users\Acer\Downloads\Collablab pages\collablab\collablab` is our active working project root going forward.
