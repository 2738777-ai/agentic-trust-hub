// 守：4812173c
import { readFileSync } from "node:fs";
if (!readFileSync(new URL("../../../worker/來客.js", import.meta.url), "utf8").includes("s.length > 60")) process.exit(1);
