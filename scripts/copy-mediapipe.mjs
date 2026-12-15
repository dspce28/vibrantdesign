// Copies the hand-tracking runtime out of node_modules so the site serves it
// itself (no third-party CDN at run time). Runs before `dev` and `build`.
import { cpSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const to = join(root, "public", "mediapipe", "wasm");
mkdirSync(to, { recursive: true });
cpSync(join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm"), to, { recursive: true });
