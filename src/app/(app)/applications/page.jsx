import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { listMyApplications } from "@/lib/services/recruitment";
import MyApplicationsList from "@/components/recruitment/MyApplicationsList";

export const metadata = {
  title: "My Applications",
};

export default async function MyApplicationsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/applications");
  }

  const supabase = await createClient();
  const { applications } = await listMyApplications(supabase, user.id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-[#191B23]">My Applications</h1>
        <p className="mt-1 text-sm text-[#717784]">
          Track your submitted project role requests, view CVs, or withdraw pending applications.
        </p>
      </div>

      <MyApplicationsList initialApplications={applications} />
    </div>
  );
}
