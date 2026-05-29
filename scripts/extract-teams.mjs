import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const htmlPath = path.join(root, "scout_lol.html");
const outPath = path.join(root, "data", "teams.json");

const html = fs.readFileSync(htmlPath, "utf8");
const match = html.match(/const TEAMS_DATA = (\{[\s\S]*?\});/);
if (!match) {
  console.error("TEAMS_DATA not found in scout_lol.html");
  process.exit(1);
}

const teams = JSON.parse(match[1]);
const list = Object.values(teams).map((t) => ({
  ...t,
  slug: slugify(t.n),
}));

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(list, null, 0));
console.log(`Wrote ${list.length} teams to ${outPath}`);

function slugify(name) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
