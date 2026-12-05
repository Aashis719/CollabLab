import { NextResponse } from "next/server";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

/**
 * Generates a short-lived signed download URL for a private CV in `join-documents`.
 * Uses the caller's authenticated Supabase session so Storage RLS enforces
 * that only the applicant or the project owner can access the file.
 */
export async function POST(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await request.json();
    const resumePath = String(body?.resumePath || "").trim();

    if (!resumePath || resumePath.includes("..")) {
      return NextResponse.json({ error: "Invalid resume path" }, { status: 400 });
    }

    const supabase = await createClient();

    // Verify caller is authorized on the join_request matching this path.
    const { data: reqRow, error: reqError } = await supabase
      .from("join_requests")
      .select("id, applicant_id, projects:project_id(owner_id)")
      .eq("resume_path", resumePath)
      .limit(1)
      .maybeSingle();

    if (reqError || !reqRow) {
      return NextResponse.json({ error: "Application document not found" }, { status: 404 });
    }

    const isApplicant = reqRow.applicant_id === user.id;
    const isOwner = reqRow.projects?.owner_id === user.id;

    if (!isApplicant && !isOwner) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const { data: signedData, error: signError } = await supabase.storage
      .from("join-documents")
      .createSignedUrl(resumePath, 300);

    if (signError || !signedData?.signedUrl) {
      return NextResponse.json(
        { error: signError?.message || "Could not generate signed URL" },
        { status: 500 }
      );
    }

    return NextResponse.json({ signedUrl: signedData.signedUrl });
  } catch {
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }
}
