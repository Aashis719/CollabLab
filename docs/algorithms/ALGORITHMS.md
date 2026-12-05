# CollabLab — Custom Domain Algorithms Documentation & Evaluation

All three CollabLab algorithms are implemented deterministically in pure JavaScript under `src/lib/algorithms/` using shared text similarity helpers in `src/lib/utils/textSimilarity.js`—without calling external AI APIs.

---

## Algorithm 1: Experience-Based Task Member Recommendation

**Module:** `src/lib/algorithms/taskRecommendation.js`  
**Problem Definition:** Project owners need to select suitable active team members for newly created or unassigned tasks without relying solely on self-declared skills.  
**Objective:** Rank active project members by combining declared skill proficiency, verified historical task experience, and deadline reliability while providing transparent explanations.

### Formula
$$\text{Score} = (\text{SkillMatch} \times 0.50) + (\text{RelevantExperience} \times 0.30) + (\text{CompletionReliability} \times 0.20)$$

* **SkillMatch ($0\text{–}100$):** Weighted overlap between `task_required_skills` and each member's `profile_skills` (`beginner=0.60`, `intermediate=0.78`, `advanced=0.92`, `expert=1.00`), falling back to TF-IDF cosine similarity if a task has no explicit required skills.
* **RelevantExperience ($0\text{–}100$):** Combines verified `experience_skills` overlap ($0.65$) and TF-IDF cosine similarity ($0.35$) between the new task's title/description and each member's immutable `member_experiences` snapshots, plus a capped volume bonus (`+7` per similar task, max `+20`).
* **CompletionReliability ($0\text{–}100$):** On-time approved rate ($0.70$) blended with first-pass approval ratio ($0.30$), smoothed toward a neutral baseline (`70`) for members with limited history (`limitedHistory: true`).

### Pseudocode
```text
FOR each active member in project:
  S <- computeSkillMatch(task.requiredSkills, member.skills)
  E <- computeRelevantExperience(task.text, task.requiredSkills, member.verifiedExperiences)
  R <- computeReliability(member.completionStats, neutralBaseline=70)
  total <- round(0.50 * S + 0.30 * E + 0.20 * R)
  explanations <- buildHumanReadableReasons(S, E, R)
RETURN members sorted by total DESC (never auto-assign)
```

```mermaid
flowchart LR
    A["Task Title + Description + Required Skills"] --> B["Skill Match (50%)"]
    A --> C["TF-IDF + Verified Experience (30%)"]
    D["Member Submission & Deadline History"] --> E["Reliability w/ Neutral Cold-Start 70 (20%)"]
    B --> F["Weighted Score (0-100) + Explanations"]
    C --> F
    E --> F
```

**Complexity:** $O(M \cdot (K + V \cdot L))$ where $M$ = active project members, $K$ = required skills, $V$ = verified experiences per member, and $L$ = average tokens per task snapshot.

---

## Algorithm 2: Project Recommendation

**Module:** `src/lib/algorithms/projectRecommendation.js`  
**Problem Definition:** Registered users face friction finding relevant public projects matching their skill set, interests, and background.  
**Objective:** Rank eligible public, non-archived, non-completed projects (excluding projects already owned or joined by the user).

### Formula
$$\text{ProjectMatch} = (\text{SkillSimilarity} \times 0.50) + (\text{InterestMatch} \times 0.30) + (\text{BioRelevance} \times 0.20)$$

* **SkillSimilarity ($0\text{–}100$):** Proficiency-weighted match between user declared + verified skills and project role skills.
* **InterestMatch ($0\text{–}100$):** Domain/category token alignment against headline, bio, and user skill categories.
* **BioRelevance ($0\text{–}100$):** TF-IDF cosine similarity between user bio/headline and project title + descriptions.

```mermaid
flowchart LR
    A["Eligible Public Projects"] --> B["Filter: Public, Open/In Progress, Not Joined/Owned"]
    B --> C["Skill Similarity (50%)"]
    B --> D["Interest / Category Match (30%)"]
    B --> E["TF-IDF Bio Relevance (20%)"]
    C --> F["Normalized Match Score (0-100)"]
    D --> F
    E --> F
```

**Complexity:** $O(P \cdot (K + L))$ over $P$ eligible public projects.

---

## Algorithm 3: Project Health & Risk Detection

**Module:** `src/lib/algorithms/projectHealth.js`  
**Problem Definition:** Teams need early warning signals when tasks slip past deadlines, stall without updates, wait too long in review, or overload specific members.  
**Objective:** Compute an interpretable `0–100` risk score, status category, per-indicator breakdown, and corrective recommendations.

### Formula
$$\text{Risk} = (\text{Overdue} \times 0.35) + (\text{Stalled} \times 0.25) + (\text{ReviewDelays} \times 0.20) + (\text{WorkloadImbalance} \times 0.20)$$

* **Thresholds:** `0–30` Healthy · `31–60` Needs Attention · `61–80` High Risk · `81–100` Critical.
* **Components:**
  * `Overdue (O)`: active overdue ratio + overdue severity days bonus.
  * `Stalled (T)`: active tasks untouched for $\ge 7$ days.
  * `ReviewDelays (D)`: submitted completions waiting $\ge 48$ hours for owner review.
  * `WorkloadImbalance (W)`: normalized coefficient of variation ($\sigma / \mu$) across active members' open task counts.

```mermaid
flowchart TD
    A["Project Tasks, Submissions & Active Members"] --> B["Overdue Tasks (35%)"]
    A --> C["Stalled >= 7d (25%)"]
    A --> D["Review Delays >= 48h (20%)"]
    A --> E["Workload CV (20%)"]
    B --> F["Risk Score (0-100)"]
    C --> F
    D --> F
    E --> F
    F --> G["Category + Explained Indicators + Suggested Actions"]
```

**Complexity:** $O(T + S + M)$ linear pass over project tasks $T$, submissions $S$, and members $M$.

---

## Automated Evaluation & Verification

Run `node --test tests/algorithms.test.mjs` to execute deterministic evaluation tests verifying:
1. Experienced & skill-matched members rank above inexperienced candidates, while zero-history candidates receive the neutral `70` reliability baseline.
2. Private, archived, and already-joined projects are strictly filtered out of project recommendations.
3. Healthy task schedules classify as `Healthy` ($\le 30$ risk), while overdue/stalled/unreviewed/imbalanced task states classify as `High Risk` or `Critical` ($\ge 61$) with actionable suggestions.
