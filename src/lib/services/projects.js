/**
 * Normalizes project records with aggregated role skills, open spots, and active team members
 * for discovery cards, dashboard grids, and public project pages.
 */
function shapeProjectSummary(project) {
  const roles = project.project_roles || [];
  const activeMembers = (project.project_members || []).filter(
    (m) => m.status === "active"
  );

  const skillMap = new Map();
  let totalOpenings = 0;
  let totalAvailableSpots = 0;

  roles.forEach((role) => {
    const filledInRole = activeMembers.filter(
      (m) => m.project_role_id === role.id
    ).length;
    totalOpenings += role.openings || 0;
    if (role.is_open) {
      totalAvailableSpots += Math.max((role.openings || 0) - filledInRole, 0);
    }

    (role.project_role_skills || []).forEach((rs) => {
      if (rs.skills && !skillMap.has(rs.skills.id)) {
        skillMap.set(rs.skills.id, rs.skills);
      }
    });
  });

  return {
    id: project.id,
    owner_id: project.owner_id,
    title: project.title,
    slug: project.slug,
    short_description: project.short_description,
    description: project.description,
    cover_image_url: project.cover_image_url,
    category: project.category,
    visibility: project.visibility,
    status: project.status,
    repository_url: project.repository_url,
    demo_url: project.demo_url,
    start_date: project.start_date,
    target_completion_date: project.target_completion_date,
    created_at: project.created_at,
    owner: project.owner || null,
    activeMemberCount: activeMembers.length,
    activeMembers: activeMembers.map((m) => ({
      id: m.id,
      user_id: m.user_id,
      membership_type: m.membership_type,
      project_role_id: m.project_role_id,
      profile: m.profiles || null,
    })),
    openRolesCount: roles.filter((r) => r.is_open).length,
    totalOpenings,
    availableSpots: totalAvailableSpots,
    skills: Array.from(skillMap.values()),
  };
}

const PROJECT_SUMMARY_SELECT = `
  id,
  owner_id,
  title,
  slug,
  short_description,
  description,
  cover_image_url,
  category,
  visibility,
  status,
  repository_url,
  demo_url,
  start_date,
  target_completion_date,
  created_at,
  owner:owner_id (
    id,
    username,
    full_name,
    avatar_url
  ),
  project_roles (
    id,
    title,
    openings,
    is_open,
    project_role_skills (
      requirement_type,
      skills (
        id,
        name,
        category
      )
    )
  ),
  project_members (
    id,
    user_id,
    project_role_id,
    membership_type,
    status,
    profiles:user_id (
      id,
      username,
      full_name,
      avatar_url
    )
  )
`;

/**
 * Fetches public projects for homepage preview and /discover search/filtering.
 */
export async function listPublicProjects(
  supabase,
  { query = "", category = "", skillId = "", status = "", page = 1, pageSize = 12 } = {}
) {
  let dbQuery = supabase
    .from("projects")
    .select(PROJECT_SUMMARY_SELECT)
    .eq("visibility", "public")
    .order("created_at", { ascending: false });

  if (status) {
    dbQuery = dbQuery.eq("status", status);
  } else {
    dbQuery = dbQuery.neq("status", "archived");
  }

  if (category && category !== "all") {
    dbQuery = dbQuery.eq("category", category);
  }

  const trimmedQuery = String(query || "").trim();
  if (trimmedQuery) {
    const safePattern = `%${trimmedQuery.replace(/[%_]/g, "")}%`;
    dbQuery = dbQuery.or(
      `title.ilike.${safePattern},short_description.ilike.${safePattern},description.ilike.${safePattern}`
    );
  }

  const { data, error } = await dbQuery;
  if (error) {
    return { projects: [], total: 0, error };
  }

  let shaped = (data || []).map(shapeProjectSummary);

  if (skillId) {
    shaped = shaped.filter((p) => p.skills.some((sk) => sk.id === skillId));
  }

  const total = shaped.length;
  const start = Math.max((page - 1) * pageSize, 0);
  const paginated = shaped.slice(start, start + pageSize);

  return { projects: paginated, total, error: null };
}

/**
 * Fetches projects where the user is an owner or active member.
 */
export async function listMyProjects(supabase, userId) {
  const { data: memberships, error: memError } = await supabase
    .from("project_members")
    .select("project_id, membership_type, status")
    .eq("user_id", userId)
    .eq("status", "active");

  if (memError || !memberships || memberships.length === 0) {
    return { projects: [], error: memError || null };
  }

  const projectIds = memberships.map((m) => m.project_id);
  const membershipMap = new Map(
    memberships.map((m) => [m.project_id, m.membership_type])
  );

  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_SUMMARY_SELECT)
    .in("id", projectIds)
    .order("created_at", { ascending: false });

  if (error) {
    return { projects: [], error };
  }

  const projects = (data || []).map((proj) => ({
    ...shapeProjectSummary(proj),
    myMembershipType: membershipMap.get(proj.id) || "member",
  }));

  return { projects, error: null };
}

/**
 * Fetches full public (or member-accessible private) project details by slug.
 * Uses only public-safe tables and project_role_availability.
 */
export async function getProjectBySlug(supabase, slug) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  if (!cleanSlug) return null;

  const { data: project, error } = await supabase
    .from("projects")
    .select(
      `
      id,
      owner_id,
      title,
      slug,
      short_description,
      description,
      cover_image_url,
      category,
      visibility,
      status,
      repository_url,
      demo_url,
      start_date,
      target_completion_date,
      created_at,
      updated_at,
      owner:owner_id (
        id,
        username,
        full_name,
        avatar_url,
        headline
      )
    `
    )
    .eq("slug", cleanSlug)
    .maybeSingle();

  if (error || !project) {
    return null;
  }

  const [rolesRes, availabilityRes, membersRes] = await Promise.all([
    supabase
      .from("project_roles")
      .select(
        `
        id,
        title,
        description,
        openings,
        is_open,
        created_at,
        project_role_skills (
          requirement_type,
          skills (
            id,
            name,
            category
          )
        )
      `
      )
      .eq("project_id", project.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("project_role_availability")
      .select("id, filled, available")
      .eq("project_id", project.id),
    supabase
      .from("project_members")
      .select(
        `
        id,
        user_id,
        project_role_id,
        membership_type,
        status,
        joined_at,
        profiles:user_id (
          id,
          username,
          full_name,
          avatar_url,
          headline
        )
      `
      )
      .eq("project_id", project.id)
      .eq("status", "active")
      .order("joined_at", { ascending: true }),
  ]);

  const availabilityMap = new Map(
    (availabilityRes.data || []).map((row) => [row.id, row])
  );

  const roles = (rolesRes.data || []).map((role) => {
    const avail = availabilityMap.get(role.id);
    const requiredSkills = (role.project_role_skills || [])
      .filter((rs) => rs.requirement_type === "required" && rs.skills)
      .map((rs) => rs.skills);
    const preferredSkills = (role.project_role_skills || [])
      .filter((rs) => rs.requirement_type === "preferred" && rs.skills)
      .map((rs) => rs.skills);

    return {
      id: role.id,
      title: role.title,
      description: role.description,
      openings: role.openings,
      is_open: role.is_open,
      filled: avail?.filled ?? 0,
      available: avail?.available ?? role.openings,
      requiredSkills,
      preferredSkills,
    };
  });

  const roleTitleMap = new Map(roles.map((r) => [r.id, r.title]));

  const members = (membersRes.data || []).map((m) => ({
    id: m.id,
    user_id: m.user_id,
    membership_type: m.membership_type,
    roleTitle:
      m.membership_type === "owner"
        ? "Project Owner"
        : roleTitleMap.get(m.project_role_id) || "Member",
    joined_at: m.joined_at,
    profile: m.profiles || null,
  }));

  return {
    project,
    roles,
    members,
  };
}
