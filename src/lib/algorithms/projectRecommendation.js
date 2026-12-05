import {
  clampScore,
  computeTfIdfSimilarities,
  tokenizeText,
} from "../utils/textSimilarity.js";

/**
 * Algorithm 2: Project Recommendation
 *
 * ProjectMatch = (SkillSimilarity * 0.50) + (InterestMatch * 0.30) + (BioRelevance * 0.20)
 *
 * Normalized to 0..100 ranking score (not a probability).
 * Automatically excludes private, archived, completed, or already-joined/owned projects.
 */

const PROFICIENCY_BONUS = {
  beginner: 0.75,
  intermediate: 0.85,
  advanced: 0.95,
  expert: 1.0,
};

function computeSkillSimilarity(userSkillMap, projectSkills = []) {
  if (!projectSkills.length) {
    return { score: userSkillMap.size > 0 ? 35 : 25, matchedNames: [] };
  }
  if (userSkillMap.size === 0) {
    return { score: 0, matchedNames: [] };
  }

  let weightedScore = 0;
  const matchedNames = [];

  projectSkills.forEach((sk) => {
    const userSkill = userSkillMap.get(sk.id);
    if (userSkill) {
      weightedScore += PROFICIENCY_BONUS[userSkill.proficiency] || 0.85;
      matchedNames.push(sk.name);
    }
  });

  const score = clampScore((weightedScore / projectSkills.length) * 100);
  return { score, matchedNames };
}

function computeInterestMatch(userProfile, userSkillCategories, project) {
  const category = String(project.category || "").toLowerCase();
  const interestText = `${userProfile?.headline || ""} ${userProfile?.bio || ""} ${(
    userProfile?.preferredCategories || []
  ).join(" ")}`.toLowerCase();

  if (!category) return 40;

  let score = 20;
  const categoryTerms = tokenizeText(category);
  const interestTerms = new Set(tokenizeText(interestText));

  const termHits = categoryTerms.filter((t) => interestTerms.has(t)).length;
  if (categoryTerms.length > 0 && termHits > 0) {
    score += Math.round((termHits / categoryTerms.length) * 55);
  }

  if (
    Array.isArray(userProfile?.preferredCategories) &&
    userProfile.preferredCategories.some((c) => c.toLowerCase() === category)
  ) {
    score = Math.max(score, 90);
  }

  // Boost if user's skill categories align with project domain
  const domainAligned = Array.from(userSkillCategories).some(
    (cat) =>
      category.includes(cat.toLowerCase()) || cat.toLowerCase().includes(category)
  );
  if (domainAligned) {
    score = Math.min(score + 25, 100);
  }

  return clampScore(score);
}

/**
 * Recommends eligible public projects for a given user profile.
 *
 * @param {Object} userContext - { userId, profile, declaredSkills, verifiedSkillIds, preferredCategories, excludedProjectIds }
 * @param {Array} candidateProjects - Array of shaped public projects
 * @returns {Array} Ranked eligible projects with `matchScore`, `breakdown`, and `reasons`
 */
export function recommendProjects(userContext, candidateProjects = []) {
  const userId = userContext?.userId || null;
  const profile = userContext?.profile || {};
  const excludedSet = new Set(userContext?.excludedProjectIds || []);

  // Only recommend eligible public, non-archived, non-completed projects not owned/joined by the user.
  const eligible = candidateProjects.filter((project) => {
    if (!project) return false;
    if (project.visibility !== "public") return false;
    if (project.status !== "open" && project.status !== "in_progress") return false;
    if (userId && project.owner_id === userId) return false;
    if (excludedSet.has(project.id)) return false;
    if (
      userId &&
      Array.isArray(project.activeMembers) &&
      project.activeMembers.some((m) => m.user_id === userId)
    ) {
      return false;
    }
    return true;
  });

  if (eligible.length === 0) return [];

  const userSkillMap = new Map();
  const userSkillCategories = new Set();

  (userContext?.declaredSkills || []).forEach((s) => {
    const id = s.skill_id || s.id;
    userSkillMap.set(id, { proficiency: s.proficiency || "intermediate" });
    if (s.category) userSkillCategories.add(s.category);
  });

  (userContext?.verifiedSkillIds || []).forEach((id) => {
    // Verified experience gets full weight
    userSkillMap.set(id, { proficiency: "expert" });
  });

  const bioQuery = `${profile.headline || ""} ${profile.bio || ""}`.trim();
  const projectDocs = eligible.map(
    (p) =>
      `${p.title || ""} ${p.short_description || ""} ${p.description || ""} ${
        p.category || ""
      }`
  );
  const bioSims = computeTfIdfSimilarities(bioQuery, projectDocs);

  const ranked = eligible.map((project, idx) => {
    const skillRes = computeSkillSimilarity(userSkillMap, project.skills || []);
    const interestScore = computeInterestMatch(
      { ...profile, preferredCategories: userContext?.preferredCategories || [] },
      userSkillCategories,
      project
    );
    const bioScore = clampScore((bioSims[idx] || 0) * 100);

    const matchScore = clampScore(
      skillRes.score * 0.5 + interestScore * 0.3 + bioScore * 0.2
    );

    const reasons = [];
    if (skillRes.matchedNames.length > 0) {
      reasons.push(
        `Matches ${skillRes.matchedNames.slice(0, 3).join(", ")}`
      );
    }
    if (interestScore >= 60 && project.category) {
      reasons.push(`Fits your ${project.category} interests`);
    }
    if (bioScore >= 25) {
      reasons.push("Relevant to your bio & background");
    }
    if (reasons.length === 0) {
      reasons.push(`${project.availableSpots || 0} open role spots available`);
    }

    return {
      ...project,
      matchScore,
      breakdown: {
        skillSimilarity: skillRes.score,
        interestMatch: interestScore,
        bioRelevance: bioScore,
      },
      matchedSkills: skillRes.matchedNames,
      reasons,
    };
  });

  return ranked.sort((a, b) => b.matchScore - a.matchScore);
}
