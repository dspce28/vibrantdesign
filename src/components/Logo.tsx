import Image from "next/image";
import Link from "next/link";

export default function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="Vibrant Designs — home" className={`relative block ${className}`}>
      <Image src="/media/brand/logo-horizontal.webp" alt="Vibrant Designs Pvt. Ltd." width={600} height={180} unoptimized priority className="h-auto w-full" />
    </Link>
  );
}
