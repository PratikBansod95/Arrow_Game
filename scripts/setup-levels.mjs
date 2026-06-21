import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SOURCE = path.resolve("D:/Apps Decompilor/trial/extracted_assets/levels");
const DEST = path.join(ROOT, "public", "levels");

const ONBOARDING = ["OG_Level0_1.json", "OG_Level4.json", "OG_Level6.json"];

function difficultyFromCells(cellCount) {
  if (cellCount >= 1200) return "Nightmare";
  if (cellCount >= 800) return "Super Hard";
  if (cellCount >= 400) return "Hard";
  return "Normal";
}

function main() {
  if (!fs.existsSync(SOURCE)) {
    console.error("Source levels not found:", SOURCE);
    process.exit(1);
  }

  fs.mkdirSync(DEST, { recursive: true });

  const allFiles = fs
    .readdirSync(SOURCE)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const onboardingSet = new Set(ONBOARDING);
  const onboarding = ONBOARDING.filter((f) => allFiles.includes(f));
  const rest = allFiles.filter((f) => !onboardingSet.has(f));

  const scored = rest.map((file) => {
    const raw = JSON.parse(fs.readFileSync(path.join(SOURCE, file), "utf8"));
    const cellCount = raw.XSize * raw.YSize;
    return {
      file,
      cellCount,
      arrowCount: raw.Arrows.length,
      raw,
    };
  });

  scored.sort((a, b) => {
    if (a.arrowCount !== b.arrowCount) return a.arrowCount - b.arrowCount;
    if (a.cellCount !== b.cellCount) return a.cellCount - b.cellCount;
    return a.file.localeCompare(b.file);
  });

  const ordered = [...onboarding, ...scored.map((s) => s.file)];
  const levels = [];
  let copied = 0;

  for (let i = 0; i < ordered.length; i++) {
    const file = ordered[i];
    const srcPath = path.join(SOURCE, file);
    const destPath = path.join(DEST, file);

    if (!fs.existsSync(srcPath)) {
      console.warn("Skip missing:", file);
      continue;
    }

    fs.copyFileSync(srcPath, destPath);
    copied++;

    const raw = JSON.parse(fs.readFileSync(srcPath, "utf8"));
    levels.push({
      id: levels.length,
      file,
      xSize: raw.XSize,
      ySize: raw.YSize,
      arrowCount: raw.Arrows.length,
      difficulty: difficultyFromCells(raw.XSize * raw.YSize),
    });
  }

  fs.writeFileSync(
    path.join(DEST, "manifest.json"),
    JSON.stringify({ levels }, null, 0)
  );

  console.log(`Copied ${copied} levels to public/levels/`);
  console.log(`Manifest: ${levels.length} entries`);
  console.log(`Onboarding: ${onboarding.join(", ")}`);
}

main();
