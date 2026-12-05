import Image from "next/image";
import { cn } from "@/lib/utils/cn";

export default function Logo({ className = "", height = 32, priority = false }) {
  return (
    <Image
      src="/images/collablab logo.png"
      alt="CollabLab"
      width={160}
      height={40}
      priority={priority}
      style={{ height: `${height}px`, width: "auto" }}
      className={cn("object-contain select-none", className)}
    />
  );
}
