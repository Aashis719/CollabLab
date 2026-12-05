import Link from "next/link";
import { Award, FolderKanban, ShieldCheck, Users } from "lucide-react";
import Card from "@/components/ui/Card";

export const metadata = {
  title: "Help & Support",
};

const GUIDE_ITEMS = [
  {
    title: "Roles & Permissions",
    body: "CollabLab uses two project membership types: Owner and Member. Owners manage project details, role openings, applications, task assignments, and completion approvals.",
    icon: Users,
  },
  {
    title: "Role Capacity & Applications",
    body: "Available spots are computed dynamically from total openings minus active members. Filled or closed roles automatically lock so teams cannot oversubscribe.",
    icon: FolderKanban,
  },
  {
    title: "Verified Work Experience",
    body: "Self-declared profile skills remain separate from verified experience. Verified experience is created only when a project owner approves your completed task submission.",
    icon: Award,
  },
  {
    title: "Privacy & Security",
    body: "You control profile visibility (Public or Private) and direct messaging privacy (Everyone, Connections Only, Nobody) from Settings.",
    icon: ShieldCheck,
  },
];

export default function HelpPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-[#191B23]">Help &amp; Support</h1>
        <p className="mt-1 text-sm text-[#717784]">
          Quick guide to how CollabLab projects, roles, and verified experience work.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {GUIDE_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="rounded-2xl">
              <div className="flex items-start gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9E5FF] text-[#7F5AF0]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-[#191B23]">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#717784]">
                    {item.body}
                  </p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[#191B23]">
            Need to update your visibility or preferences?
          </h2>
          <p className="text-xs text-[#717784]">
            Manage profile visibility and messaging privacy in Settings.
          </p>
        </div>
        <Link
          href="/settings"
          className="inline-flex h-9 items-center rounded-lg bg-[#7F5AF0] px-4 text-xs font-semibold text-white hover:bg-[#6B46E5] self-start"
        >
          Open Settings
        </Link>
      </Card>
    </div>
  );
}
