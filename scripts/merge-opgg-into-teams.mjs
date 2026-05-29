/**
 * @deprecated Utilise clean-teams.mjs
 */
import { spawnSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "clean-teams.mjs");
spawnSync(process.execPath, [script], { stdio: "inherit" });
