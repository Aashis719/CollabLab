import { clampScore, computeTfIdfSimilarities } from "../utils/textSimilarity.js";

/**
 * Algorithm 1: Experience-Based Task Member Recommendation
 *
 * Score = (SkillMatch * 0.50) + (RelevantExperience * 0.30) + (CompletionReliability * 0.20)
 *
 * Each component is normalized to 0..100.
 * Members with no verified deadline completion history receive a neutral
 * baseline (70) with `limitedHistory: true` rather than an automatic 0.
 */

const PROFICIENCY_WEIGHTS = {
  beginner: 0.6,
  intermediate: 0.78,
  advanced: 0.92,
  expert: 1.0,
};

const NEUTRAL_RELIABILITY_BASELINE = 70;

function computeSkillMatchScore(taskSkillIds, taskText, memberSkills = []) {
  if (!taskSkillIds || taskSkillIds.length === 0) {
    if (!memberSkills.length) {
      return { score: 40, matchedCount: 0, totalRequired: 0, matchedNames: [] };
    }
    const skillText = memberSkills.map((s) => s.name).join(" ");
    const [sim] = computeTfIdfSimilarities(taskText, [skillText]);
    return {
      score: clampScore(40 + sim * 60),
      matchedCount: 0,
      totalRequired: 0,
      matchedNames: [],
    };
  }

  const memberSkillMap = new Map(
    memberSkills.map((s) => [s.skill_id || s.id, s])
  );

  let weightedHits = 0;
  const matchedNames = [];

  taskSkillIds.forEach((reqId) => {
    const found = memberSkillMap.get(reqId);
    if (found) {
      const weight = PROFICIENCY_WEIGHTS[found.proficiency] || 0.75;
      weightedHits += weight;
      matchedNames.push(found.name);
    }
  });

  const score = clampScore((weightedHits / taskSkillIds.length) * 100);
  return {
    score,
    matchedCount: matchedNames.length,
    totalRequired: taskSkillIds.length,
    matchedNames,
  };
}

function computeRelevantExperienceScore(taskSkillIds, taskText, verifiedExperiences = []) {
  if (!verifiedExperiences || verifiedExperiences.length === 0) {
    return { score: 0, similarCount: 0, verifiedSkillMatches: 0 };
  }

  const reqSet = new Set(taskSkillIds || []);
  const expDocs = verifiedExperiences.map(
    (exp) =>
      `${exp.taskTitle || exp.task_title_snapshot || ""} ${
        exp.taskDescription || exp.task_description_snapshot || ""
      } ${(exp.skills || []).map((s) => s.name).join(" ")}`
  );

  const textSims = computeTfIdfSimilarities(taskText, expDocs);

  let bestScore = 0;
  let similarCount = 0;
  const matchedVerifiedSkillIds = new Set();

  verifiedExperiences.forEach((exp, idx) => {
    const expSkills = exp.skills || [];
    let overlapRatio = 0;

    if (reqSet.size > 0) {
      let overlap = 0;
      expSkills.forEach((sk) => {
        if (reqSet.has(sk.id)) {
          overlap += 1;
          matchedVerifiedSkillIds.add(sk.id);
        }
      });
      overlapRatio = overlap / reqSet.size;
    }

    const textSim = textSims[idx] || 0;
    const relevance = reqSet.size > 0 ? overlapRatio * 0.65 + textSim * 0.35 : textSim;

    if (relevance >= 0.25 || overlapRatio > 0) {
      similarCount += 1;
    }
    if (relevance > bestScore) {
      bestScore = relevance;
    }
  });

  // Bonus for repeated verified relevant tasks (diminishing returns up to +20)
  const volumeBonus = Math.min(similarCount * 7, 20);
  const rawScore = bestScore * 80 + volumeBonus;

  return {
    score: clampScore(rawScore),
    similarCount,
    verifiedSkillMatches: matchedVerifiedSkillIds.size,
  };
}

function computeReliabilityScore(completionStats = {}) {
  const {
    approvedCount = 0,
    onTimeCount = 0,
    withDeadlineCount = 0,
    rejectedCount = 0,
  } = completionStats;

  if (approvedCount === 0 && rejectedCount === 0) {
    return {
      score: NEUTRAL_RELIABILITY_BASELINE,
      limitedHistory: true,
      onTimeRate: null,
    };
  }

  let baseRate = 0.75;
  if (withDeadlineCount > 0) {
    baseRate = onTimeCount / withDeadlineCount;
  } else if (approvedCount > 0) {
    baseRate = 0.85;
  }

  const totalAttempts = approvedCount + rejectedCount;
  const approvalRatio = totalAttempts > 0 ? approvedCount / totalAttempts : 1;

  // Blend on-time delivery (70%) and first-pass approval ratio (30%),
  // smoothed lightly toward the neutral baseline for 1-2 task histories.
  const observedScore = (baseRate * 0.7 + approvalRatio * 0.3) * 100;
  const confidence = Math.min(totalAttempts / 4, 1);
  const blended =
    observedScore * confidence + NEUTRAL_RELIABILITY_BASELINE * (1 - confidence);

  return {
    score: clampScore(blended),
    limitedHistory: totalAttempts < 2,
    onTimeRate: withDeadlineCount > 0 ? Math.round(baseRate * 100) : null,
  };
}

/**
 * Ranks active project members for a task. Never auto-assigns members.
 *
 * @param {Object} task - { title, description, requiredSkillIds }
 * @param {Array} candidates - Active project members with skills, experiences, and completionStats
 * @returns {Array} Ranked list of candidates with scores and explanations
 */
export function recommendTaskMembers(task, candidates = []) {
  const taskTitle = String(task?.title || "").trim();
  const taskDescription = String(task?.description || "").trim();
  const taskSkillIds = Array.isArray(task?.requiredSkillIds)
    ? task.requiredSkillIds
    : [];
  const taskText = `${taskTitle} ${taskDescription}`.trim();

  const ranked = candidates.map((member) => {
    const skillResult = computeSkillMatchScore(
      taskSkillIds,
      taskText,
      member.skills || []
    );
    const expResult = computeRelevantExperienceScore(
      taskSkillIds,
      taskText,
      member.verifiedExperiences || []
    );
    const relResult = computeReliabilityScore(member.completionStats || {});

    const totalScore = clampScore(
      skillResult.score * 0.5 +
        expResult.score * 0.3 +
        relResult.score * 0.2
    );

    const explanations = [];
    if (skillResult.totalRequired > 0) {
      explanations.push(
        `Matches ${skillResult.matchedCount} of ${skillResult.totalRequired} required skill${
          skillResult.totalRequired === 1 ? "" : "s"
        }${
          skillResult.matchedNames.length > 0
            ? ` (${skillResult.matchedNames.slice(0, 3).join(", ")})`
            : ""
        }.`
      );
    } else {
      explanations.push("General skill alignment evaluated against task summary.");
    }

    if (expResult.similarCount > 0) {
      explanations.push(
        `Has completed ${expResult.similarCount} similar verified task${
          expResult.similarCount === 1 ? "" : "s"
        }.`
      );
    } else {
      explanations.push("No verified prior tasks matching this task yet.");
    }

    if (relResult.limitedHistory) {
      explanations.push(
        "Limited completion history — neutral reliability baseline applied."
      );
    } else if (relResult.onTimeRate !== null) {
      explanations.push(
        `${relResult.onTimeRate}% on-time verified completion record.`
      );
    } else {
      explanations.push("Strong verified completion approval record.");
    }

    return {
      user_id: member.user_id,
      profile: member.profile || null,
      roleTitle: member.roleTitle || "Member",
      score: totalScore,
      breakdown: {
        skillMatch: skillResult.score,
        relevantExperience: expResult.score,
        reliability: relResult.score,
      },
      limitedHistory: relResult.limitedHistory,
      matchedSkills: skillResult.matchedNames,
      similarVerifiedCount: expResult.similarCount,
      explanations,
    };
  });

  return ranked.sort((a, b) => b.score - a.score);
}
