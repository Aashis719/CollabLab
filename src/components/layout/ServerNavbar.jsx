import { unstable_rethrow } from "next/navigation";
import { getCurrentUser, createClient } from "@/lib/supabase/server";
import Navbar from "@/components/layout/Navbar";

export default async function ServerNavbar() {
  const user = await getCurrentUser();
  let profile = null;

  if (user) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("profiles")
        .select("username, full_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      profile = data || null;
    } catch (err) {
      unstable_rethrow(err);
      profile = null;
    }
  }

  return <Navbar user={user} profile={profile} />;
}
