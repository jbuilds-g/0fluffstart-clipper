const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ignoreList = [
  "dist",
  "node_modules",
  "scripts",
  ".git",
  ".github",
  ".gitignore",
  ".prettierignore",
  ".vscode",
  "LICENSE",
  "README.md",
  "PRIVACY.md",
  "manifest.json",
  "manifest.firefox.json",
];

const ROOT_DIR = path.join(__dirname, "..");

function buildPackage(target, manifestSrc, zipName) {
  const distDir = path.join(ROOT_DIR, "dist", target);
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  const filesToInclude = fs
    .readdirSync(ROOT_DIR)
    .filter((file) => !ignoreList.includes(file) && !file.endsWith(".zip"));

  filesToInclude.forEach((file) => {
    const srcPath = path.join(ROOT_DIR, file);
    if (fs.existsSync(srcPath)) {
      fs.cpSync(srcPath, path.join(distDir, file), { recursive: true });
    }
  });

  fs.copyFileSync(
    path.join(ROOT_DIR, manifestSrc),
    path.join(distDir, "manifest.json"),
  );

  const zipPath = path.join(ROOT_DIR, zipName);
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

  if (process.platform === "win32") {
    execSync(`tar -a -c -f "${zipPath}" -C "${distDir}" *`);
  } else {
    execSync(`cd "${distDir}" && zip -r "${zipPath}" ./*`);
  }

  console.log(`Created ${zipName}`);
  console.log(`Unpacked extension folder: dist/${target}`);
}

const baseManifest = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, "manifest.json"), "utf8"),
);
const version = baseManifest.version || "1.0.0";

buildPackage(
  "chrome",
  "manifest.json",
  `0fluffstart-clipper-chrome-v${version}.zip`,
);
buildPackage(
  "firefox",
  "manifest.firefox.json",
  `0fluffstart-clipper-firefox-v${version}.zip`,
);
