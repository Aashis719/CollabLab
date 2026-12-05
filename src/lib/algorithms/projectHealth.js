import { clampScore } from "../utils/textSimilarity.js";

/**
 * Algorithm 3: Project Health & Risk Detection
 *
 * Risk = (Overdue * 0.35) + (Stalled * 0.25) + (ReviewDelays * 0.20) + (WorkloadImbalance * 0.20)
 *
 * Each component is normalized to 0..100.
 * Risk thresholds (initial):
 *   0-30  -> Healthy
 *   31-60 -> Needs Attention
 *   61-80 -> High Risk
 *   81-100 -> Critical
 */

const STALLED_DAYS_THRESHOLD = 7;
const REVIEW_DELAY_HOURS_THRESHOLD = 48;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_HOUR = 60 * 60 * 1000;

function getRiskCategory(riskScore) {
  if (riskScore <= 30) {
    return { status: "Healthy", variant: "success" };
  }
  if (riskScore <= 60) {
    return { status: "Needs Attention", variant: "warning" };
  }
  if (riskScore <= 80) {
    return { status: "High Risk", variant: "danger" };
  }
  return { status: "Critical", variant: "danger" };
}

/**
 * Computes project risk score, health score, explained indicators, and suggested corrective actions.
 *
 * @param {Object} params
 * @param {Array} params.tasks - Project tasks with status, deadline, updated_at, assignees, submissions
 * @param {Array} params.members - Active project members
 * @param {Date|string|number} [params.now] - Reference timestamp (defaults to current time)
 */
export function analyzeProjectHealth({ tasks = [], members = [], now = new Date() }) {
  const refDate = now instanceof Date ? now : new Date(now);
  const nowMs = refDate.getTime();

  const activeTasks = tasks.filter((t) => t.status !== "done");
  const totalTasks = tasks.length;

  if (totalTasks === 0) {
    return {
      riskScore: 0,
      healthScore: 100,
      status: "Healthy",
      variant: "success",
      components: {
        overdue: 0,
        stalled: 0,
        reviewDelays: 0,
        workloadImbalance: 0,
      },
      counts: {
        overdueCount: 0,
        stalledCount: 0,
        delayedReviewsCount: 0,
      },
      indicators: [
        {
          key: "empty",
          label: "No tasks yet",
          severity: "low",
          score: 0,
          explanation: "Create and assign initial tasks to start tracking project health.",
        },
      ],
      suggestedActions: [
        "Create initial project tasks with realistic deadlines and assign active members.",
      ],
    };
  }

  // 1. Overdue Tasks Component (0..100)
  const overdueTasks = activeTasks.filter(
    (t) => t.deadline && new Date(t.deadline).getTime() < nowMs
  );
  const overdueRatio =
    activeTasks.length > 0 ? overdueTasks.length / activeTasks.length : 0;
  const maxOverdueDays = overdueTasks.reduce((maxD, t) => {
    const days = (nowMs - new Date(t.deadline).getTime()) / MS_PER_DAY;
    return Math.max(maxD, days);
  }, 0);
  const overdueSeverityBonus = Math.min(maxOverdueDays * 3, 25);
  const overdueScore =
    overdueTasks.length === 0
      ? 0
      : clampScore(overdueRatio * 85 + overdueSeverityBonus);

  // 2. Stalled Tasks Component (0..100): open tasks untouched for >= 7 days
  const stalledTasks = activeTasks.filter((t) => {
    const lastTouch = t.updated_at || t.created_at;
    if (!lastTouch) return false;
    const daysIdle = (nowMs - new Date(lastTouch).getTime()) / MS_PER_DAY;
    return daysIdle >= STALLED_DAYS_THRESHOLD;
  });
  const stalledRatio =
    activeTasks.length > 0 ? stalledTasks.length / activeTasks.length : 0;
  const stalledScore =
    stalledTasks.length === 0 ? 0 : clampScore(stalledRatio * 100);

  // 3. Review Delays Component (0..100): submitted work waiting >= 48h for owner review
  const pendingSubmissions = [];
  tasks.forEach((t) => {
    (t.submissions || []).forEach((s) => {
      if (s.status === "submitted" && s.submitted_at) {
        pendingSubmissions.push(s);
      }
    });
  });

  const delayedSubmissions = pendingSubmissions.filter((s) => {
    const hoursWaiting = (nowMs - new Date(s.submitted_at).getTime()) / MS_PER_HOUR;
    return hoursWaiting >= REVIEW_DELAY_HOURS_THRESHOLD;
  });

  let reviewDelayScore = 0;
  if (pendingSubmissions.length > 0 && delayedSubmissions.length > 0) {
    const delayRatio = delayedSubmissions.length / pendingSubmissions.length;
    const maxWaitHours = delayedSubmissions.reduce((maxH, s) => {
      return Math.max(maxH, (nowMs - new Date(s.submitted_at).getTime()) / MS_PER_HOUR);
    }, 0);
    reviewDelayScore = clampScore(
      delayRatio * 75 + Math.min((maxWaitHours - 48) / 4, 25)
    );
  }

  // 4. Workload Imbalance Component (0..100)
  const workloadByMember = new Map(members.map((m) => [m.user_id, 0]));
  activeTasks.forEach((t) => {
    (t.assignees || []).forEach((a) => {
      workloadByMember.set(a.user_id, (workloadByMember.get(a.user_id) || 0) + 1);
    });
  });

  let workloadImbalanceScore = 0;
  const loads = Array.from(workloadByMember.values());
  if (loads.length > 1 && activeTasks.length > 0) {
    const mean = loads.reduce((sum, v) => sum + v, 0) / loads.length;
    if (mean > 0) {
      const variance =
        loads.reduce((sum, v) => sum + (v - mean) ** 2, 0) / loads.length;
      const stdDev = Math.sqrt(variance);
      const cv = stdDev / mean; // coefficient of variation
      workloadImbalanceScore = clampScore(Math.min(cv / 1.2, 1) * 100);
    }
  }

  const riskScore = clampScore(
    overdueScore * 0.35 +
      stalledScore * 0.25 +
      reviewDelayScore * 0.2 +
      workloadImbalanceScore * 0.2
  );
  const healthScore = 100 - riskScore;
  const category = getRiskCategory(riskScore);

  const indicators = [
    {
      key: "overdue",
      label: "Overdue Tasks",
      score: overdueScore,
      severity: overdueScore >= 60 ? "high" : overdueScore >= 30 ? "medium" : "low",
      explanation:
        overdueTasks.length === 0
          ? "All active tasks are within their deadlines."
          : `${overdueTasks.length} of ${activeTasks.length} active task(s) are past due.`,
    },
    {
      key: "stalled",
      label: "Stalled Tasks",
      score: stalledScore,
      severity: stalledScore >= 60 ? "high" : stalledScore >= 30 ? "medium" : "low",
      explanation:
        stalledTasks.length === 0
          ? "No active tasks have stalled over 7 days."
          : `${stalledTasks.length} active task(s) have had no updates for ${STALLED_DAYS_THRESHOLD}+ days.`,
    },
    {
      key: "reviewDelays",
      label: "Review Delays",
      score: reviewDelayScore,
      severity:
        reviewDelayScore >= 60 ? "high" : reviewDelayScore >= 30 ? "medium" : "low",
      explanation:
        delayedSubmissions.length === 0
          ? "Submitted completions are being reviewed promptly."
          : `${delayedSubmissions.length} completion submission(s) have waited ${REVIEW_DELAY_HOURS_THRESHOLD}+ hours for owner review.`,
    },
    {
      key: "workloadImbalance",
      label: "Workload Balance",
      score: workloadImbalanceScore,
      severity:
        workloadImbalanceScore >= 60
          ? "high"
          : workloadImbalanceScore >= 30
          ? "medium"
          : "low",
      explanation:
        workloadImbalanceScore < 30
          ? "Open tasks are evenly distributed across active members."
          : "Open task assignments are concentrated on a subset of the team.",
    },
  ];

  const suggestedActions = [];
  if (overdueTasks.length > 0) {
    suggestedActions.push(
      `Prioritize or reschedule ${overdueTasks.length} overdue task(s) to clear delivery bottlenecks.`
    );
  }
  if (delayedSubmissions.length > 0) {
    suggestedActions.push(
      `Review ${delayedSubmissions.length} pending completion submission(s) so members earn verified experience and unblock Done status.`
    );
  }
  if (stalledTasks.length > 0) {
    suggestedActions.push(
      `Check in with assignees on ${stalledTasks.length} stalled task(s) or split large deliverables.`
    );
  }
  if (workloadImbalanceScore >= 40) {
    suggestedActions.push(
      "Rebalance upcoming tasks toward members with lower active workload."
    );
  }
  if (suggestedActions.length === 0) {
    suggestedActions.push(
      "Project health looks strong—keep reviewing submissions promptly and updating deadlines."
    );
  }

  return {
    riskScore,
    healthScore,
    status: category.status,
    variant: category.variant,
    components: {
      overdue: overdueScore,
      stalled: stalledScore,
      reviewDelays: reviewDelayScore,
      workloadImbalance: workloadImbalanceScore,
    },
    counts: {
      overdueCount: overdueTasks.length,
      stalledCount: stalledTasks.length,
      delayedReviewsCount: delayedSubmissions.length,
    },
    indicators,
    suggestedActions,
  };
}
