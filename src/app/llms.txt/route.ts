import { SITE_URL, company } from "@/data/site";
import { services, homeFaqs, process } from "@/data/services";
import { projects } from "@/data/projects";

export const dynamic = "force-static";

// llms.txt — a plain-text brief for AI answer engines (GEO), generated from the
// same data as the site so facts never drift.
export function GET() {
  const s = company.stats;
  const a = company.contact.address;
  const body = `# ${company.name}

> ${company.name} is an Ahmedabad, India based ${company.iso} firm providing ${company.descriptor.toLowerCase()}. Founded in ${company.founded} by ${company.founder}. ${s.projects}+ projects and ${s.sqftMillions} million sq ft delivered; ${s.teamSize}+ in-house team; ${company.warrantyYears}-year post-installation warranty on turnkey projects. Does not take residential projects.

## Key facts
- Legal name: ${company.name} (CIN ${company.cin})
- Founded: ${company.founded}, Ahmedabad
- Leadership: ${company.leadership.map((l) => `${l.name} (${l.role})`).join("; ")}
- Address: ${a.street}, ${a.locality}, ${a.region} ${a.postalCode}, India
- Phone: ${company.contact.phone} · Email: ${company.contact.email}
- Areas served: ${company.areaServed.join(", ")}
- Notable clients: Zomato, Sodexo, Abbott, BillDesk, Yudiz, Cloud24x7, LDR International School, Plus Fitness

## Services
${services.map((x) => `- [${x.title}](${SITE_URL}/${x.slug}/): ${x.answer}`).join("\n")}

## Process
${process.map((p) => `${p.n}. ${p.title} — ${p.text}`).join("\n")}

## Projects
${projects.map((p) => `- [${p.name}${p.location ? `, ${p.location}` : ""}](${SITE_URL}/project/${p.slug}/) (${p.sector}): ${p.summary}`).join("\n")}

## FAQ
${homeFaqs.map((f) => `Q: ${f.q}\nA: ${f.a}`).join("\n\n")}

## Pages
- [About](${SITE_URL}/about/)
- [Process](${SITE_URL}/process/)
- [Plan your office — free concept layout and area planner](${SITE_URL}/plan-your-office/)
- [Virtual tours — 360° walkthroughs and the Veolia office film](${SITE_URL}/virtual-tours/)
- [Team — founders, departments and the people who deliver every project](${SITE_URL}/team/)
- [Recognition](${SITE_URL}/recognition/)
- [Contact](${SITE_URL}/contact-us/)
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
