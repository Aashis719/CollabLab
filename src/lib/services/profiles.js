/**
 * Loads the authenticated user's profile, declared skills, and skill catalog.
 */
export async function getOwnProfileEditorData(supabase, userId) {
  const [profileRes, skillsRes, catalogRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, username, full_name, avatar_url, headline, bio, location, github_url, portfolio_url, website_url, visibility, created_at"
      )
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("profile_skills")
      .select("skill_id, proficiency, created_at, skills(id, name, category)")
      .eq("profile_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("skills")
      .select("id, name, category")
      .order("category", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  return {
    profile: profileRes.data || null,
    profileError: profileRes.error || null,
    declaredSkills: (skillsRes.data || []).map((row) => ({
      skill_id: row.skill_id,
      proficiency: row.proficiency,
      name: row.skills?.name || "Unknown Skill",
      category: row.skills?.category || "General",
    })),
    catalog: catalogRes.data || [],
  };
}

/**
 * Loads a public (or owner-viewed private) profile by username along with
 * self-declared skills, verified work experiences, and visible projects.
 */
export async function getPublicProfileByUsername(supabase, username) {
  const cleanUsername = String(username || "").trim().toLowerCase();
  if (!cleanUsername) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select(
      "id, username, full_name, avatar_url, headline, bio, location, github_url, portfolio_url, website_url, visibility, created_at"
    )
    .eq("username", cleanUsername)
    .maybeSingle();

  if (error || !profile) {
    return null;
  }

  const [skillsRes, experiencesRes, membershipsRes, ownedProjectsRes] =
    await Promise.all([
      supabase
        .from("profile_skills")
        .select("skill_id, proficiency, skills(id, name, category)")
        .eq("profile_id", profile.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("member_experiences")
        .select(
          `
        id,
        task_title_snapshot,
        task_description_snapshot,
        completed_at,
        verified_at,
        projects:project_id (
          id,
          title,
          slug,
          category,
          visibility
        ),
        experience_skills (
          skills (
            id,
            name,
            category
          )
        )
      `
        )
        .eq("user_id", profile.id)
        .order("verified_at", { ascending: false }),
      supabase
        .from("project_members")
        .select(
          `
        id,
        project_id,
        project_role_id,
        membership_type,
        joined_at,
        projects:project_id (
          id,
          title,
          slug,
          short_description,
          category,
          status,
          visibility,
          created_at
        )
      `
        )
        .eq("user_id", profile.id)
        .eq("status", "active")
        .order("joined_at", { ascending: false }),
      supabase
        .from("projects")
        .select(
          "id, title, slug, short_description, category, status, visibility, created_at"
        )
        .eq("owner_id", profile.id)
        .order("created_at", { ascending: false }),
    ]);

  const declaredSkills = (skillsRes.data || []).map((row) => ({
    skill_id: row.skill_id,
    proficiency: row.proficiency,
    name: row.skills?.name || "Unknown Skill",
    category: row.skills?.category || "General",
  }));

  const verifiedExperiences = (experiencesRes.data || []).map((exp) => ({
    id: exp.id,
    taskTitle: exp.task_title_snapshot,
    taskDescription: exp.task_description_snapshot,
    completedAt: exp.completed_at,
    verifiedAt: exp.verified_at,
    project: exp.projects || null,
    skills: (exp.experience_skills || [])
      .map((es) => es.skills)
      .filter(Boolean),
  }));

  const memberships = membershipsRes.data || [];
  const roleIds = Array.from(
    new Set(memberships.map((m) => m.project_role_id).filter(Boolean))
  );

  let roleTitleMap = new Map();
  if (roleIds.length > 0) {
    const { data: roleRows } = await supabase
      .from("project_roles")
      .select("id, title")
      .in("id", roleIds);
    roleTitleMap = new Map((roleRows || []).map((r) => [r.id, r.title]));
  }

  const projectMap = new Map();

  for (const m of memberships) {
    if (!m.projects) continue;
    projectMap.set(m.projects.id, {
      id: m.projects.id,
      title: m.projects.title,
      slug: m.projects.slug,
      short_description: m.projects.short_description,
      category: m.projects.category,
      status: m.projects.status,
      visibility: m.projects.visibility,
      created_at: m.projects.created_at,
      joined_at: m.joined_at,
      membership_type: m.membership_type,
      roleTitle:
        m.membership_type === "owner"
          ? "Project Owner"
          : roleTitleMap.get(m.project_role_id) || "Member",
      skills: [],
    });
  }

  for (const p of ownedProjectsRes.data || []) {
    if (!projectMap.has(p.id)) {
      projectMap.set(p.id, {
        id: p.id,
        title: p.title,
        slug: p.slug,
        short_description: p.short_description,
        category: p.category,
        status: p.status,
        visibility: p.visibility,
        created_at: p.created_at,
        joined_at: p.created_at,
        membership_type: "owner",
        roleTitle: "Project Owner",
        skills: [],
      });
    }
  }

  const projectIds = Array.from(projectMap.keys());
  if (projectIds.length > 0) {
    const { data: roleSkillsData } = await supabase
      .from("project_roles")
      .select("project_id, project_role_skills ( skills ( id, name ) )")
      .in("project_id", projectIds);

    const skillsByProject = new Map();
    for (const r of roleSkillsData || []) {
      const existing = skillsByProject.get(r.project_id) || new Map();
      for (const rs of r.project_role_skills || []) {
        if (rs.skills && !existing.has(rs.skills.id)) {
          existing.set(rs.skills.id, rs.skills);
        }
      }
      skillsByProject.set(r.project_id, existing);
    }

    for (const [pid, proj] of projectMap.entries()) {
      const skMap = skillsByProject.get(pid);
      if (skMap) {
        proj.skills = Array.from(skMap.values()).slice(0, 3);
      }
    }
  }

  const projects = Array.from(projectMap.values()).sort(
    (a, b) =>
      new Date(b.joined_at || b.created_at) -
      new Date(a.joined_at || a.created_at)
  );

  return {
    profile,
    declaredSkills,
    verifiedExperiences,
    projects,
  };
}
