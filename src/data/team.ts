// From the company profile (UPDATED_VDPL_Profile.pdf). Photos in /media/team/<slug>.webp
// and a square face crop in /media/team/<slug>-face.webp.
import { spectrum } from "./site";

export type DeptId = "architecture" | "design" | "projects" | "sales" | "operations" | "accounts" | "admin";
export type Person = { slug: string; name: string; role: string; dept: DeptId | "leadership"; bio?: string };

// Seven departments, one ribbon of the butterfly each.
export const departments: { id: DeptId; label: string; color: string; blurb: string }[] = [
  { id: "architecture", label: "Architecture", color: spectrum[0], blurb: "Structure, services and the shell everything else sits in." },
  { id: "design", label: "Design", color: spectrum[1], blurb: "Layouts, materials and the 3D you approve before anything is built." },
  { id: "projects", label: "Project Management", color: spectrum[2], blurb: "Sites, schedules, vendors and quality, through to the snag list." },
  { id: "sales", label: "Sales & Marketing", color: spectrum[3], blurb: "Your first call, the site survey and the story of every finished space." },
  { id: "operations", label: "Operations", color: spectrum[4], blurb: "Purchase, process and people, so every site has what it needs." },
  { id: "accounts", label: "Accounts", color: spectrum[5], blurb: "Transparent estimates and payment schedules you can follow." },
  { id: "admin", label: "Admin", color: spectrum[6], blurb: "The studio that keeps forty people moving." },
];

export const leaders: Person[] = [
  {
    slug: "kunal-mevcha", name: "Kunal Mevcha", role: "Managing Director", dept: "leadership",
    bio: "Founded the studio in 2006. Known for growing the business and for exceeding client expectations, with a commitment to excellence on every site.",
  },
  {
    slug: "priyanka-mevcha", name: "Priyanka Mevcha", role: "Director", dept: "leadership",
    bio: "Drives the studio's growth with a keen eye for detail and the client relationships that bring people back for their next office.",
  },
  {
    slug: "vatsal-thacker", name: "Vatsal Thacker", role: "CEO", dept: "leadership",
    bio: "Leads strategy and innovation across design and delivery. “Alone we can do little thing, together we can do so much.”",
  },
];

export const people: Person[] = [
  { slug: "monika-amera", name: "Monika Amera", role: "Senior Architect", dept: "architecture" },
  { slug: "shrey-shingala", name: "Shrey Shingala", role: "Junior Architect", dept: "architecture" },
  { slug: "vaishnavi-parmar", name: "Vaishnavi Parmar", role: "Interior Designer", dept: "design" },
  { slug: "mokshi-porwal", name: "Mokshi Porwal", role: "Interior Designer", dept: "design" },
  { slug: "utsav-thakkar", name: "Utsav Thakkar", role: "Interior Designer", dept: "design" },
  { slug: "jaimin-panchal", name: "Jaimin Panchal", role: "Interior Designer", dept: "design" },
  { slug: "devendra-pandey", name: "Devendra Pandey", role: "3D Visualiser", dept: "design" },
  { slug: "pranav-jolapara", name: "Pranav Jolapara", role: "Project Manager", dept: "projects" },
  { slug: "nilesh-pawar", name: "Nilesh Pawar", role: "Project Manager", dept: "projects" },
  { slug: "jayesh-lohar", name: "Jayesh Lohar", role: "Project Manager", dept: "projects" },
  { slug: "ansh-mishra", name: "Ansh Mishra", role: "Site Engineer", dept: "projects" },
  { slug: "mahesh-bamaniya", name: "Mahesh Bamaniya", role: "Multi-skill Technician", dept: "projects" },
  { slug: "siddharth-chhatrala", name: "Siddharth Chhatrala", role: "Sales Head", dept: "sales" },
  { slug: "devanshi-parekh", name: "Devanshi Parekh", role: "Digital Marketing Executive", dept: "sales" },
  { slug: "jash-buddhbhatti", name: "Jash Buddhbhatti", role: "Digital Marketing Executive", dept: "sales" },
  { slug: "ravi-chhatrodiya", name: "Ravi Chhatrodiya", role: "Graphic Designer & Video Editor", dept: "sales" },
  { slug: "pratibha-chauhan", name: "Pratibha Chauhan", role: "SCT Head", dept: "operations" },
  { slug: "dhruv-darji", name: "Dhruv Darji", role: "Purchase Head", dept: "operations" },
  { slug: "anjali-ankoya", name: "Anjali Ankoya", role: "Process Coordinator", dept: "operations" },
  { slug: "sheetal-dahibavkar", name: "Sheetal Dahibavkar", role: "HR", dept: "operations" },
  { slug: "darshansinh-gohil", name: "Darshansinh Gohil", role: "Senior Accountant", dept: "accounts" },
  { slug: "rajvi-patel", name: "Rajvi Patel", role: "Junior Accountant", dept: "accounts" },
  { slug: "bhaumik-rabari", name: "Bhaumik Rabari", role: "Office Clerk", dept: "admin" },
  { slug: "hemraj-tungariya", name: "Hemraj Tungariya", role: "Office Clerk", dept: "admin" },
];

export const deptColor = (d: Person["dept"]) => (d === "leadership" ? "#ffffff" : departments.find((x) => x.id === d)!.color);
