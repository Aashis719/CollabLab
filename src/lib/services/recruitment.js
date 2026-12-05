
/**
 * Fetches all join requests submitted by the authenticated user.
 */
export async function listMyApplications(supabase, userId) {
  const { data, error } = await supabase
    .from("join_requests")
    .select(`
      id,
      project_id,
      project_role_id,
      cover_letter,
      resume_path,
      portfolio_url,
      status,
      reviewed_at,
      created_at,
      projects:project_id (
        id,
        title,
        slug,
        status,
        category
      ),
      project_roles:project_role_id (
        id,
        title,
        is_open
      )
    `)
    .eq("applicant_id", userId)
    .order("created_at", { ascending: false });

  return {
    applications: data || [],
    error: error || null,
  };
}

/**
 * Fetches owner-only project recruitment data
 * (roles + availability + applications).
 */
export async function getOwnerRecruitmentBundle(supabase, slug, userId) {
  const { data: project, error: projErr } = await supabase
    .from("projects")
    .select("id, owner_id, title, slug, status, visibility")
    .eq("slug", String(slug || "").trim().toLowerCase())
    .maybeSingle();

  if (projErr || !project || project.owner_id !== userId) {
    return null;
  }

  const [availabilityRes, requestsRes] = await Promise.all([
    supabase
      .from("project_role_availability")
      .select("id, title, openings, is_open, filled, available")
      .eq("project_id", project.id)
      .order("title", { ascending: true }),

    supabase
      .from("join_requests")
      .select(`
        id,
        project_id,
        applicant_id,
        project_role_id,
        cover_letter,
        resume_path,
        portfolio_url,
        status,
        reviewed_at,
        created_at,
        applicant:profiles!join_requests_applicant_id_fkey (
          id,
          username,
          full_name,
          avatar_url,
          headline
        ),
        role:project_roles!join_requests_project_role_id_project_id_fkey (
          id,
          title
        )
      `)
      .eq("project_id", project.id)
      .order("created_at", { ascending: false }),
  ]);

  console.log("OWNER RECRUITMENT DEBUG:", {
    projectId: project.id,
    projectOwner: project.owner_id,
    currentUser: userId,
    availabilityError: availabilityRes.error,
    requestsError: requestsRes.error,
    requestsCount: requestsRes.data?.length,
    requests: requestsRes.data,
  });

  return {
    project,
    roles: availabilityRes.data || [],
    requests: requestsRes.data || [],
  };
}
