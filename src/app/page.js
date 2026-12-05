import { Suspense } from "react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  CheckSquare,
  Compass,
  FolderKanban,
  Search,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { listPublicProjects } from "@/lib/services/projects";
import ServerNavbar from "@/components/layout/ServerNavbar";
import Footer from "@/components/layout/Footer";
import ProjectCard from "@/components/projects/ProjectCard";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import Logo from "@/components/shared/Logo";

const FEATURE_HIGHLIGHTS = [
  {
    title: "Discover Projects",
    description: "Find exciting collaborative projects to join and contribute to.",
    icon: Search,
  },
  {
    title: "Collaborate with Peers",
    description: "Work alongside engineers, designers, researchers, and founders.",
    icon: Users,
  },
  {
    title: "Manage Tasks",
    description: "Organize team deliverables cleanly with structured Kanban boards.",
    icon: CheckSquare,
  },
  {
    title: "Track Project Progress",
    description: "Monitor project health, workload balance, and verified experience.",
    icon: BarChart3,
  },
];

const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Create your profile",
    description: "Showcase your skills, bio, and portfolio links.",
  },
  {
    step: "2",
    title: "Discover and request to join projects",
    description: "Apply to open roles that match your goals and abilities.",
  },
  {
    step: "3",
    title: "Collaborate and build together",
    description: "Deliver tasks and earn owner-verified practical experience.",
  },
]; 

async function FeaturedProjectsGrid() {
  let projects = [];
  try {
    const supabase = await createClient();
    const res = await listPublicProjects(supabase, { pageSize: 4 });
    projects = res.projects || [];
  } catch (err) {
    unstable_rethrow(err);
    projects = [];
  }

  if (projects.length === 0) {
    return (
      <EmptyState
        icon={Compass}
        title="No public projects published yet"
        description="Be the first to launch a collaborative project and recruit contributors by role."
        action={
          <Link
            href="/register"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
          >
            <span>Get Started</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {projects.map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Suspense
        fallback={
          <div className="h-16 border-b border-[#E8E9EF] bg-white" aria-hidden="true" />
        }
      >
        <ServerNavbar />
      </Suspense>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#E8E9EF] bg-gradient-to-b from-[#FAF9FE] via-white to-white">
          <div className="mx-auto max-w-7xl px-4 pt-16 pb-20 sm:px-6 lg:px-8 lg:pt-20">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="text-4xl font-bold tracking-tight text-[#191B23] sm:text-5xl lg:text-[52px] lg:leading-[1.12]">
                Build Projects. Collaborate Together.{" "}
                <span className="text-[#7F5AF0]">Grow Together.</span>
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#717784] sm:text-lg">
                Discover meaningful projects, collaborate with talented contributors across
                disciplines, and turn your ideas into verified real-world experience.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/discover"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7F5AF0] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#6B46E5]"
                >
                  <span>Explore Projects</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center rounded-xl border border-[#E8E9EF] bg-white px-6 text-sm font-semibold text-[#191B23] hover:bg-[#F8F9FC]"
                >
                  Get Started
                </Link>
              </div>
            </div>

            {/* Product Preview Showcase Frame (matching homepage mockup) */}
            <div className="relative mx-auto mt-14 max-w-5xl">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-6 -top-4 -bottom-6 rounded-3xl bg-[#E9E5FF]/55 blur-2xl"
              />
              <div className="relative overflow-hidden rounded-2xl border border-[#E8E9EF] bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-[#E8E9EF] bg-[#F8F9FC] px-5 py-3">
                  <Logo height={24} />
                  <div className="hidden sm:flex h-8 w-72 items-center gap-2 rounded-lg border border-[#E8E9EF] bg-white px-3 text-xs text-[#717784]">
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Search projects, roles, or skills...</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-[#7F5AF0] px-3 py-1.5 text-xs font-medium text-white">
                      + Create Project
                    </span>
                  </div>
                </div>

                <div className="grid md:grid-cols-12">
                  <div className="hidden md:block md:col-span-3 border-r border-[#E8E9EF] bg-white p-4">
                    <div className="flex flex-col gap-1 text-xs font-medium text-[#717784]">
                      <div className="rounded-lg px-3 py-2">Dashboard</div>
                      <div className="rounded-lg px-3 py-2">Discover</div>
                      <div className="rounded-lg bg-[#E9E5FF] px-3 py-2 text-[#6B46E5]">
                        My Projects
                      </div>
                      <div className="rounded-lg px-3 py-2">Connections</div>
                      <div className="rounded-lg px-3 py-2">Messages</div>
                      <div className="rounded-lg px-3 py-2">Notifications</div>
                    </div>
                  </div>

                  <div className="md:col-span-9 p-5 sm:p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-base font-bold text-[#191B23]">My Projects</p>
                        <p className="text-xs text-[#717784]">
                          Manage the projects you create and collaborate on.
                        </p>
                      </div>
                      <span className="hidden sm:inline-flex rounded-lg bg-[#E9E5FF] px-2.5 py-1 text-xs font-medium text-[#6B46E5]">
                        Role-Based Teams
                      </span>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      {[
                        {
                          title: "AI Study Assistant",
                          desc: "Intelligent study companion with curated resources.",
                          tags: ["AI / ML", "React"],
                          status: "In Progress",
                        },
                        {
                          title: "Campus Event Hub",
                          desc: "Manage and discover community events cleanly.",
                          tags: ["Next.js", "Tailwind"],
                          status: "Open",
                        },
                        {
                          title: "Smart Expense Tracker",
                          desc: "Collaborative budgeting & analytics workspace.",
                          tags: ["React", "Supabase"],
                          status: "Open",
                        },
                      ].map((preview) => (
                        <div
                          key={preview.title}
                          className="rounded-xl border border-[#E8E9EF] bg-[#F8F9FC]/60 p-3.5"
                        >
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#E9E5FF] text-[#7F5AF0]">
                            <FolderKanban className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <p className="mt-2.5 text-xs font-semibold text-[#191B23]">
                            {preview.title}
                          </p>
                          <p className="mt-1 text-[11px] text-[#717784] line-clamp-2">
                            {preview.desc}
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-1">
                            {preview.tags.map((t) => (
                              <span
                                key={t}
                                className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#191B23] border border-[#E8E9EF]"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                          <div className="mt-3 flex items-center justify-between text-[10px]">
                            <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 font-medium text-[#15803D]">
                              {preview.status}
                            </span>
                            <span className="text-[#717784]">Verified Tasks</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4-Column Feature Row */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURE_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#E8E9EF] bg-white p-5 shadow-2xs"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E9E5FF] text-[#7F5AF0]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 text-sm font-semibold text-[#191B23]">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#717784]">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Featured Public Projects */}
        <section id="discover-preview" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 className="text-2xl font-bold text-[#191B23]">Featured Projects</h2>
            <Link
              href="/discover"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#7F5AF0] hover:text-[#6B46E5]"
            >
              <span>View All Projects</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <Suspense
            fallback={
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-64 w-full" />
              </div>
            }
          >
            <FeaturedProjectsGrid />
          </Suspense>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-center text-2xl font-bold text-[#191B23]">How It Works</h2>
          <div className="relative mt-10 grid gap-8 md:grid-cols-3">
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-5 left-[18%] right-[18%] h-px bg-[#E8E9EF]"
            />
            {HOW_IT_WORKS.map((step) => (
              <div
                key={step.step}
                className="relative flex flex-col items-center text-center"
              >
                <span className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#7F5AF0] text-sm font-bold text-white shadow-xs">
                  {step.step}
                </span>
                <h3 className="mt-4 text-sm font-semibold text-[#191B23]">
                  {step.title}
                </h3>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#717784]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#E9E5FF] bg-gradient-to-r from-[#E9E5FF]/80 via-[#F4F1FF] to-[#E9E5FF]/80 px-6 py-12 text-center">
            <h2 className="text-2xl font-bold text-[#191B23] sm:text-3xl">
              Your next great project starts here.
            </h2>
            <p className="mt-2 text-sm text-[#717784]">
              Find your next opportunity to build something meaningful and prove your work.
            </p>
            <div className="mt-6">
              <Link
                href="/register"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7F5AF0] px-6 text-sm font-semibold text-white hover:bg-[#6B46E5]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
