import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getOwnProfileEditorData } from "@/lib/services/profiles";
import ProfileForm from "@/components/profile/ProfileForm";
import SkillManager from "@/components/profile/SkillManager";

export const metadata = {
  title: "Edit Profile",
};

export default async function EditProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile/edit");
  }

  const supabase = await createClient();
  const { profile, declaredSkills, catalog } = await getOwnProfileEditorData(
    supabase,
    user.id
  );

  const fallbackName =
    user.user_metadata?.full_name || user.email?.split("@")[0] || "Member";
  const fallbackUsername =
    user.user_metadata?.username || `user_${user.id.replace(/-/g, "").slice(0, 8)}`;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-[#191B23]">Profile &amp; Skills</h1>
        <p className="mt-1 text-sm text-[#717784]">
          Manage your public identity, portfolio links, visibility, and self-declared skills.
        </p>
      </div>

      <ProfileForm
        userId={user.id}
        userEmail={user.email}
        initialProfile={profile}
        fallbackName={fallbackName}
        fallbackUsername={fallbackUsername}
      />

      <SkillManager
        userId={user.id}
        initialSkills={declaredSkills}
        initialCatalog={catalog}
      />
    </div>
  );
}
