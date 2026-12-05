# COLLABLAB
## Product Requirements Document (PRD)

**Product:** CollabLab  
**Tagline:** Collaborate. Build. Grow.  
**Document Version:** 1.0  
**Product Type:** Professional Project Collaboration Platform  
**Primary Stack:** Next.js, React, JavaScript, Tailwind CSS, Supabase  
**Database:** PostgreSQL  
**Deployment:** Vercel + Supabase

---

# 1. Product Overview

## 1.1 Introduction

CollabLab is a professional project collaboration platform that allows people to discover projects, create collaborative opportunities, recruit contributors, manage project work, communicate, and build verified practical experience.

The platform is designed for a broad audience, including:

- Students
- Independent developers
- Software engineers
- Designers
- Freelancers
- Researchers
- Professionals
- Entrepreneurs
- People interested in collaborative projects

CollabLab is not restricted to educational institutions or students. It should provide a professional environment where people from different backgrounds can work together.

## 1.2 Problem Statement

People often have skills, ideas, and interests but struggle to find suitable projects and collaborators.

Project owners face difficulties recruiting people with relevant skills and assigning work to appropriate team members.

Additionally, people need a way to demonstrate practical experience beyond self-declared skills.

CollabLab addresses these problems through:

- Project discovery and recommendations.
- Role-based project recruitment.
- Project collaboration workspaces.
- Experience-based task member recommendations.
- Verified experience records.
- Communication and networking.
- Project analytics and health monitoring.

## 1.3 Product Vision

To create a professional environment where people can discover opportunities, collaborate on meaningful projects, develop practical skills, and build a record of verified experience.

## 1.4 Product Goals

1. Make project discovery easier.
2. Simplify project creation and team recruitment.
3. Help project owners identify suitable contributors.
4. Provide organized project management tools.
5. Build a reliable record of verified contributions.
6. Improve collaboration through integrated messaging.
7. Provide meaningful project insights and recommendations.
8. Create a professional network around collaborative work.

---

# 2. User Types and Permissions

CollabLab supports the following user types. These are user categories, not separate account types.

## 2.1 Registered User

Every registered user can:

- Create and manage their profile.
- Add skills and professional information.
- Discover public projects.
- Receive project recommendations.
- Create projects.
- Apply to available project roles.
- Save projects.
- Browse public profiles.
- Send connection requests.
- Start direct conversations, subject to recipient privacy settings.
- Block other users.

## 2.2 Project Owner

A project owner is the user who creates a project.

The owner can:

- Edit and manage their project.
- Define required project roles.
- Configure role openings.
- Review project applications.
- Approve or reject applications.
- Manage project members.
- Create and manage tasks.
- Assign one or multiple members to tasks.
- Review task completion submissions.
- Approve or reject completed work.
- View project analytics.
- Manage project group communication.

## 2.3 Project Member

A project member is a user whose application has been approved or who has otherwise been legitimately added through an authorized project membership operation.

Members can:

- View their project workspace.
- View project tasks.
- Update permitted task statuses.
- Submit assigned work for approval.
- Participate in project group chat.
- Mention other project members.
- View task activity history.
- View relevant project analytics.

Each member has a project-specific role title, such as Frontend Developer, Backend Developer, or UI/UX Designer.

There are only two membership types:

- Owner
- Member

There is no Admin or Manager membership type.

---

# 3. Authentication and Profile Requirements

## 3.1 Authentication

Use Supabase Authentication.

Required features:

- User registration.
- Login.
- Logout.
- Password reset.
- Session management.
- Protected application routes.

The user profile must be created after successful registration.

## 3.2 User Profile

Each profile should support:

- Username.
- Full name.
- Profile picture.
- Professional headline.
- Bio.
- Location.
- Skills.
- Skill proficiency levels.
- GitHub profile URL.
- Portfolio URL.
- Personal website URL.
- Profile visibility.
- Account creation date.

GitHub is only a profile link. There is no GitHub OAuth integration or contribution tracking.

## 3.3 Skills

Users can add and remove skills from their profiles.

Each skill should have:

- Skill name.
- Category.
- Proficiency level.

Profile skills are self-declared and must remain separate from verified work experience.

## 3.4 Public Profiles

Each user should have a public profile URL using their username.

Example:

`/profile/username`

Public profiles should display permitted information, including:

- Profile picture.
- Name and username.
- Headline.
- Bio.
- Skills.
- GitHub link.
- Portfolio link.
- Public verified experience.

Private profiles must not expose information to unauthorized viewers.

---

# 4. Public Homepage

The public homepage should introduce CollabLab and encourage visitors to register.

Required sections:

1. Navigation bar.
2. Hero section.
3. Product introduction.
4. How CollabLab works.
5. Discover projects preview.
6. Collaboration features.
7. Experience and recommendation features.
8. Call to action.
9. Footer.

Primary actions:

- Get Started.
- Sign In.
- Explore public projects.

Visitors should be able to browse public project details without logging in.

Applying, saving, messaging, and other account-specific actions require authentication.

---

# 5. Project Discovery

## 5.1 Discover Projects Page

The authenticated homepage should be the project discovery experience.

Users should be able to:

- Browse public projects.
- Search by project title and description.
- Filter by category.
- Filter by skills.
- Filter by project status.
- View available project roles.
- View team information.
- Open project details.
- Save projects.
- Receive personalized recommendations.

## 5.2 Project Recommendation

The system should recommend projects based on:

- Profile skill similarity.
- Interest and category match.
- Bio and project description relevance.

Proposed scoring model:

`Project Match = (Skill Similarity × 0.50) + (Interest Match × 0.30) + (Bio Relevance × 0.20)`

Scores should be normalized to 0–100.

This is a ranking score, not a probability.

Only eligible projects should appear in the recommendation results. Exclude projects that are archived, private to the user, or otherwise unavailable for discovery.

---

# 6. Project Creation and Management

## 6.1 Project Creation

Every registered user can create projects.

There is no student-only restriction or verification requirement for basic project creation.

Project creation fields:

- Project title.
- Short description.
- Full description.
- Category.
- Cover image.
- Visibility.
- Project status.
- GitHub repository URL.
- Demo URL.
- Start date.
- Target completion date.
- Required roles.

## 6.2 Project Visibility

Two visibility options:

**Public**
- Anyone, including visitors without accounts, can view public project details.
- Public projects can appear in discovery.
- Only authenticated users can apply or use account-specific features.
- Private project workspace information must remain protected.

**Private**
- Project information and workspace are accessible only to the owner and authorized project members.
- Private projects must not appear in public discovery.
- Unauthorized users cannot access private project information.

## 6.3 Project Status

Supported project statuses:

- Open.
- In Progress.
- Completed.
- Archived.

Project status and recruitment status must be treated separately.

A project can be in progress while still accepting new members.

## 6.4 Project Roles

The owner defines the roles required for their project.

Examples:

- Frontend Developer.
- Backend Developer.
- UI/UX Designer.
- Mobile Developer.
- Data Analyst.
- Content Writer.

Each role includes:

- Role name.
- Description.
- Number of openings.
- Required skills.
- Preferred skills.
- Whether recruitment is open.

A single role can have multiple openings.

The system must calculate available openings based on active approved members.

`Available Openings = Total Openings - Active Members in Role`

When the role is filled:

- Hide it from the available role selection in application forms.
- Prevent new applications for that role.
- Prevent approval if capacity has already been reached.

Role capacity must be enforced through a database transaction.

If a member leaves or is removed, the role can become available again when recruitment remains open.

---

# 7. Project Application and Recruitment

## 7.1 Application Form

Users applying to a project must provide:

- Selected project role.
- Cover letter.
- CV or resume attachment.
- Portfolio link (optional but recommended).

The application must be linked to a specific project and role.

## 7.2 Application Status

Supported statuses:

- Pending.
- Approved.
- Rejected.
- Withdrawn.

## 7.3 Application Workflow

1. User opens public project details.
2. User selects an available role.
3. User writes a cover letter.
4. User uploads their CV or resume.
5. User optionally adds a portfolio URL.
6. User submits the application.
7. The request becomes Pending.
8. The project owner receives a notification.
9. The owner views application details and attached documents.
10. The owner approves or rejects the application.

## 7.4 Approval Workflow

When the owner approves:

- Validate that the request is pending.
- Validate that the applicant is eligible.
- Check that the role still has capacity.
- Lock the role during the capacity check.
- Create an active project membership.
- Set the correct project-specific role.
- Update the application to Approved.
- Notify the applicant.

All critical changes must happen in one transaction.

## 7.5 Rejection Workflow

When the owner rejects:

- Update the application status to Rejected.
- Do not create an applicant notification.
- Allow the user to apply again.
- Restore the application action to Request to Join if the role still has an opening.

A user must not have multiple pending applications for the same project.

---

# 8. Project Workspace

Each project must have a dedicated workspace accessible to authorized members.

Main sections:

1. Overview.
2. Tasks.
3. Project Chat.
4. Analytics.

## 8.1 Project Overview

Display:

- Project title.
- Description.
- Cover image.
- Project category.
- Project status.
- GitHub repository link.
- Demo link.
- Owner information.
- Team members.
- Each member's role.
- Total team size.
- Project creation date.
- Project dates.

The owner should be able to edit project details and manage members.

---

# 9. Task Management

## 9.1 Kanban Board

Provide four task statuses:

- To Do.
- In Progress.
- Review.
- Done.

Users should be able to view tasks according to their status and permissions.

## 9.2 Task Creation

The project owner can create tasks with:

- Task title.
- Description.
- Required skills.
- Priority.
- Deadline.
- One or multiple assignees.

Task priority options:

- Low.
- Medium.
- High.
- Urgent.

The owner should be able to create a task before assigning members.

After the task title and required skills are entered, show recommended existing project members.

## 9.3 Task Member Recommendation

Use the experience-based recommendation algorithm.

Inputs:

- Task title.
- Task description.
- Required skills.
- Existing active project members.
- Their profile skills.
- Their verified experience.
- Their completion reliability.

Scoring model:

`Score = (Skill Match × 0.50) + (Relevant Experience × 0.30) + (Reliability × 0.20)`

Each component is scored from 0–100.

The system ranks suitable members and provides useful explanations.

The project owner chooses the final assignees.

The system must not automatically assign members.

## 9.4 Task Assignments

A task can have:

- One assigned member.
- Multiple assigned members.

Only active members of the relevant project can be assigned.

A member should not be assigned the same task more than once.

## 9.5 Task Completion

Each assigned member submits their own completion submission.

Submission information includes:

- Submission note.
- Submission timestamp.

The project owner can approve or reject each submission.

If rejected, the member can update and resubmit.

**A task with multiple assignees becomes Done only after every assigned member's submission has been approved.**

If even one member has not submitted or has a rejected submission awaiting resubmission, the task must not be marked Done.

## 9.6 Task Activity History

Task details must display a chronological activity history.

Automatically record:

- Task created.
- Status changed.
- Priority changed.
- Deadline changed.
- Member assigned.
- Member removed.
- Completion submitted.
- Completion approved.
- Completion rejected.

Each activity should record:

- Task ID.
- Actor ID.
- Event type.
- Relevant change details.
- Timestamp.

Activity history must be generated through trusted database logic.

It must not be manually created or edited by ordinary users.

There is no task comments feature.

---

# 10. Verified Experience

Verified experience is a core product capability.

Profile skills and verified experience are separate concepts.

When the project owner approves a member's completion submission:

- Create a verified experience record.
- Link it to the user.
- Link it to the project.
- Link it to the task.
- Record the skills used.
- Record who approved it.
- Record the verification timestamp.

Verified experience should be usable in future task recommendations.

The system must not generate verified experience merely because a user was assigned to a task or marked it as complete.

Only owner-approved completion generates verified experience.

---

# 11. Project Analytics

The analytics page should provide meaningful project-level information.

Required metrics:

- Total tasks.
- Completed tasks.
- Pending tasks.
- In-progress tasks.
- Tasks awaiting review.
- Overdue tasks.
- Active team members.
- Workload per member.
- Project health score.
- Risk indicators.
- Suggested actions.

Do not include:

- Task completion trend charts.
- Priority analysis.
- Report export functionality.

## 11.1 Project Health

Calculate project risk using:

- Overdue tasks.
- Stalled tasks.
- Review delays.
- Workload imbalance.

Proposed model:

`Risk = (Overdue × 0.35) + (Stalled × 0.25) + (Review Delays × 0.20) + (Workload Imbalance × 0.20)`

Each component is normalized to 0–100.

Initial interpretation:

- 0–30: Healthy.
- 31–60: Needs Attention.
- 61–80: High Risk.
- 81–100: Critical.

These thresholds must be tested and evaluated.

Provide clear explanations for risk indicators rather than displaying only a score.

---

# 12. Connections

Users should be able to build professional connections.

Required features:

- Browse users.
- Send connection requests.
- Receive requests.
- Accept requests.
- Reject requests.
- Cancel sent requests.
- View accepted connections.

Prevent duplicate pending requests and self-connection requests.

---

# 13. Direct Messaging

Any registered user can start a direct conversation, subject to the recipient's privacy settings.

Privacy settings:

- Everyone.
- Connections Only.
- Nobody.

Users can block other users.

Blocked users cannot send messages to each other.

The system must enforce these restrictions in backend logic and database access policies.

Support:

- Direct conversations.
- Message history.
- Message timestamps.
- Message editing.
- Soft deletion.
- Unread message indicators.
- Conversation list.

---

# 14. Project Group Chat

Every project should have a project group conversation.

Only active project members can access it.

Required features:

- Send and receive messages.
- View message history.
- Mention project members using @mentions.
- Receive notifications when mentioned.
- Track unread messages.

Use the same underlying conversation and message architecture as direct messaging.

---

# 15. Notifications

Provide a central notification center.

Supported events:

- Project application received (owner).
- Project application approved (applicant).
- Task assigned.
- Task completion submitted.
- Task completion approved.
- Task completion rejected.
- Connection request received.
- Connection accepted.
- New message.
- Project mention.

Do not send notifications to applicants when their project application is rejected.

Notifications should include the relevant action and destination.

Users can mark notifications as read.

Respect notification preferences.

---

# 16. Saved Projects

Users can save projects to revisit later.

Required features:

- Save project.
- Remove saved project.
- View saved projects.
- Prevent duplicate saves.

---

# 17. Settings and Privacy

Users should be able to manage:

- Profile visibility.
- Message privacy.
- Notification preferences.
- Account settings.

Privacy settings must be enforced on the backend.

---

# 18. Main Algorithms

CollabLab contains three primary custom algorithms.

## Algorithm 1: Experience-Based Task Member Recommendation

Purpose: Recommend suitable existing project members for newly created tasks.

Inputs:
- Task title.
- Required skills.
- Profile skills.
- Verified task experience.
- Completion reliability.

Scoring:
- Skill Match: 50%.
- Relevant Experience: 30%.
- Completion Reliability: 20%.

Output:
A ranked list of recommended members and their explanations.

## Algorithm 2: Project Recommendation

Purpose: Recommend relevant projects to users.

Scoring:
- Skill Similarity: 50%.
- Interest Match: 30%.
- Bio Relevance: 20%.

Output:
A ranked list of relevant public projects.

## Algorithm 3: Project Health and Risk Detection

Purpose: Identify projects that need attention.

Inputs:
- Overdue tasks.
- Stalled tasks.
- Review delays.
- Workload imbalance.

Output:
Risk score, project health status, and suggested actions.

All three algorithms should be implemented in JavaScript with clearly documented logic and test cases.

The algorithms should be evaluated with sample datasets and documented results.

---

# 19. Database Requirements

Use Supabase PostgreSQL.

Required database principles:

- Normalized relational schema.
- UUID primary keys.
- Foreign key relationships.
- Appropriate unique constraints.
- Check constraints.
- Indexes.
- Timestamps.
- Database triggers.
- PostgreSQL functions.
- Row Level Security.
- Secure Storage policies.

Important rules:

1. Supabase Auth manages identity.
2. Profiles reference Auth users.
3. Profile skills are separate from verified experience.
4. Project membership is separate from project roles.
5. Role capacity is enforced transactionally.
6. Task assignments support multiple members.
7. Each assigned member submits completion independently.
8. A task becomes Done only after every assigned member's completion is approved.
9. Verified experience is generated only from owner-approved submissions.
10. Task activity history is automatically generated and immutable to ordinary users.
11. Public projects are viewable without login.
12. Private projects are accessible only to authorized users.
13. Private application documents are protected.
14. Messages respect privacy settings and user blocks.

---

# 20. Non-Functional Requirements

## Security
- RLS on exposed database tables.
- Secure authentication.
- Private file storage.
- Server-side authorization.
- No service-role key in frontend code.
- Protection against unauthorized project access.
- Protection against application and role-capacity race conditions.

## Performance
- Pagination for large lists.
- Indexed queries.
- Efficient search and filtering.
- Avoid unnecessary database requests.
- Load project analytics efficiently.
- Use Realtime selectively.

## Usability
- Consistent navigation.
- Clear feedback after actions.
- Loading states.
- Empty states.
- Error states.
- Success states.
- Responsive interfaces.
- Accessible form controls.

## Maintainability
- Reusable React components.
- Modular JavaScript.
- Separate business logic from UI.
- Consistent naming.
- Well-organized database functions.
- Documented algorithms.

---

# 21. Acceptance Criteria

The product will be considered functionally complete when the following conditions are satisfied.

1. Users can register and manage profiles.
2. Any registered user can create a project.
3. Public projects are accessible to logged-out visitors.
4. Private projects are protected.
5. Owners can create roles with multiple openings.
6. Users can apply with a selected role, cover letter, and CV.
7. Owners receive application notifications.
8. Approval creates a project membership and an applicant notification.
9. Rejection creates no applicant notification.
10. Filled roles cannot receive further approvals.
11. Role availability updates when members leave or are removed.
12. Project members can manage tasks according to their permissions.
13. Task recommendations use skills, verified experience, and reliability.
14. Tasks support multiple assignees.
15. Each assigned member submits completion independently.
16. Tasks become Done only after every assigned member is approved.
17. Verified experience is generated after approval.
18. Task activity history is automatically recorded.
19. No task comments feature exists.
20. Project analytics show the specified metrics without excluded charts or exports.
21. Users can connect and message one another under privacy restrictions.
22. Blocking prevents direct messaging.
23. Project group chat supports @mentions.
24. Notifications behave according to the specified workflows.
25. Users can save projects.
26. RLS and Storage policies prevent unauthorized access.

---

# 22. Out of Scope for Initial Version

Do not implement these unless explicitly requested later:

- GitHub OAuth.
- GitHub contribution tracking.
- Automatic GitHub repository synchronization.
- AI API-powered recommendations.
- Automatic task assignment.
- Admin or manager project membership roles.
- Task comments.
- Task completion trend analytics.
- Priority analysis charts.
- Analytics report exports.
- Paid subscriptions.
- Payment processing.
- Video calls.
- Public ratings or reviews of users.

---

# 23. Development Principles

Build CollabLab incrementally.

Recommended order:

1. Authentication and profiles.
2. Skills and profile management.
3. Project creation and discovery.
4. Project roles and recruitment.
5. Project workspace and membership.
6. Task management and activity history.
7. Task completion and verified experience.
8. Task recommendation algorithm.
9. Project analytics and health algorithm.
10. Project recommendation algorithm.
11. Connections.
12. Direct messaging and group chat.
13. Notifications.
14. Saved projects.
15. Security review and testing.
16. Deployment and final documentation.

Do not implement everything in one step.

Before implementing each phase:
- Review the relevant requirements.
- Inspect the existing codebase.
- Confirm database dependencies.
- Identify permissions and edge cases.
- Explain the planned changes.
- Implement only the agreed scope.
- Test the workflow before proceeding.

The final product should be a polished, secure, professional collaboration platform—not merely a CRUD demonstration.