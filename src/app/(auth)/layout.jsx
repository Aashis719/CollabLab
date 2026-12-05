import Link from "next/link";
import Logo from "@/components/shared/Logo";

export default function AuthLayout({ children }) {
  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden bg-[#FAF9FE]">
      {/* Subtle decorative lavender shapes matching design */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#E9E5FF]/60 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-[#E9E5FF]/60 blur-2xl"
      />

      <header className="relative z-10 px-4 pt-5 sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" className="inline-flex items-center">
            <Logo height={30} priority />
          </Link>
          <Link
            href="/"
            className="text-sm font-medium text-[#717784] hover:text-[#191B23]"
          >
            Back to Home
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-[440px]">{children}</div>
      </main>
    </div>
  );
}
