import Link from "next/link";
import Logo from "@/components/shared/Logo";

export default function Footer() {
  return (
    <footer className="border-t border-[#E8E9EF] bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div>
          <Logo height={28} />
          <p className="mt-1.5 text-xs text-[#717784]">Collaborate. Build. Grow.</p>
        </div>

       

        <p className="text-xs text-[#717784]">
          © 2026 CollabLab. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
