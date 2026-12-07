import Link from "next/link";
import JsonLd from "./JsonLd";
import { breadcrumbLd } from "@/lib/seo";

export default function Breadcrumbs({ items }: { items: { name: string; path: string }[] }) {
  const all = [{ name: "Home", path: "/" }, ...items];
  return (
    <>
      <JsonLd data={breadcrumbLd(all)} />
      <nav aria-label="Breadcrumb" className="container-x pt-28 text-xs text-stone">
        <ol className="flex flex-wrap gap-2">
          {all.map((it, i) => (
            <li key={it.path} className="flex gap-2">
              {i < all.length - 1 ? (
                <>
                  <Link href={it.path} className="link-underline hover:text-bone">
                    {it.name}
                  </Link>
                  <span aria-hidden>/</span>
                </>
              ) : (
                <span aria-current="page" className="text-bone/80">
                  {it.name}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
