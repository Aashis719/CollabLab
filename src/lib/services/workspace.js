import { getProjectBySlug } from "@/lib/services/projects";

/**
 * Loads the protected project workspace bundle.
 * Returns null if the project does not exist or the user is not an active member.
 */
export async function getWorkspaceBundle(supabase, slug, userId) {
  const projectBundle = await getProjectBySlug(supabase, slug);
  if (!projectBundle) return null;

  const { project, roles, members } = projectBundle;
  const activeMembership = members.find((m) => m.user_id === userId);
  if (!activeMembership) {
    return null;
  }

  const isOwner = project.owner_id === userId;

  const memberUserIds = members.map((m) => m.user_id);

  const [
    tasksRes,
    skillsRes,
    pendingAppsRes,
    memberSkillsRes,
    memberExpRes,
    memberSubsRes,
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        `
        id,
        project_id,
        created_by,
        title,
        description,
        status,
        priority,
        deadline,
        created_at,
        updated_at,
        creator:created_by (
          id,
          username,
          full_name,
          avatar_url
        ),
        task_required_skills (
          skill_id,
          skills (
            id,
            name,
            category
          )
        ),
        task_assignees (
          user_id,
          assigned_at,
          profiles:user_id (
            id,
            username,
            full_name,
            avatar_url
          )
        ),
        task_completion_submissions (
          id,
          task_id,
          user_id,
          submission_note,
          status,
          submitted_at,
          reviewed_by,
          reviewed_at,
          feedback
        ),
        task_activity (
          id,
          task_id,
          actor_id,
          event_type,
          details,
          created_at,
          actor:actor_id (
            id,
            username,
            full_name,
            avatar_url
          )
        )
      `
      )
      .eq("project_id", project.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("skills")
      .select("id, name, category")
      .order("name", { ascending: true }),
    isOwner
      ? supabase
          .from("join_requests")
          .select("id", { count: "exact", head: true })
          .eq("project_id", project.id)
          .eq("status", "pending")
      : Promise.resolve({ count: 0 }),
    memberUserIds.length > 0
      ? supabase
          .from("profile_skills")
          .select("profile_id, skill_id, proficiency, skills(id, name, category)")
          .in("profile_id", memberUserIds)
      : Promise.resolve({ data: [] }),
    memberUserIds.length > 0
      ? supabase
          .from("member_experiences")
          .select(
            "id, user_id, task_title_snapshot, task_description_snapshot, experience_skills(skills(id, name))"
          )
          .in("user_id", memberUserIds)
      : Promise.resolve({ data: [] }),
    memberUserIds.length > 0
      ? supabase
          .from("task_completion_submissions")
          .select("user_id, status, submitted_at, tasks(deadline)")
          .in("user_id", memberUserIds)
          .in("status", ["approved", "rejected"])
      : Promise.resolve({ data: [] }),
  ]);

  const enrichedMembers = members.map((member) => {
    const skills = (memberSkillsRes.data || [])
      .filter((r) => r.profile_id === member.user_id)
      .map((r) => ({
        skill_id: r.skill_id,
        proficiency: r.proficiency,
        name: r.skills?.name || "",
        category: r.skills?.category || "",
      }));

    const verifiedExperiences = (memberExpRes.data || [])
      .filter((e) => e.user_id === member.user_id)
      .map((e) => ({
        id: e.id,
        taskTitle: e.task_title_snapshot,
        taskDescription: e.task_description_snapshot,
        skills: (e.experience_skills || []).map((es) => es.skills).filter(Boolean),
      }));

    const subs = (memberSubsRes.data || []).filter(
      (s) => s.user_id === member.user_id
    );
    const approvedSubs = subs.filter((s) => s.status === "approved");
    const rejectedCount = subs.filter((s) => s.status === "rejected").length;
    const withDeadline = approvedSubs.filter((s) => s.tasks?.deadline);
    const onTimeCount = withDeadline.filter(
      (s) => new Date(s.submitted_at) <= new Date(s.tasks.deadline)
    ).length;

    return {
      ...member,
      skills,
      verifiedExperiences,
      completionStats: {
        approvedCount: approvedSubs.length,
        onTimeCount,
        withDeadlineCount: withDeadline.length,
        rejectedCount,
      },
    };
  });

  const tasks = (tasksRes.data || []).map((t) => ({
    id: t.id,
    project_id: t.project_id,
    created_by: t.created_by,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    deadline: t.deadline,
    created_at: t.created_at,
    updated_at: t.updated_at,
    creator: t.creator || null,
    requiredSkills: (t.task_required_skills || [])
      .map((rs) => rs.skills)
      .filter(Boolean),
    assignees: (t.task_assignees || [])
      .map((a) => ({
        user_id: a.user_id,
        assigned_at: a.assigned_at,
        profile: a.profiles || null,
      })),
    submissions: t.task_completion_submissions || [],
    activity: (t.task_activity || []).sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    ),
  }));

  const aggregatedSkillMap = new Map();
  roles.forEach((role) => {
    [...(role.requiredSkills || []), ...(role.preferredSkills || [])].forEach((sk) => {
      if (sk && !aggregatedSkillMap.has(sk.id)) {
        aggregatedSkillMap.set(sk.id, sk);
      }
    });
  });

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "done").length;
  const progressPct =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    project,
    roles,
    members: enrichedMembers,
    isOwner,
    activeMembership,
    tasks,
    totalTasks,
    completedTasks,
    progressPct,
    projectSkills: Array.from(aggregatedSkillMap.values()),
    skillsCatalog: skillsRes.data || [],
    pendingApplicationsCount: pendingAppsRes.count || 0,
  };
}
