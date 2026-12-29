import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultRepoRoot = path.resolve(__dirname, '..');
const defaultProjectRoot = path.resolve(defaultRepoRoot, '..');

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

export function syncPackageVersions(repoRoot = defaultRepoRoot, projectRoot = defaultProjectRoot) {
  const rootPkg = readJson(path.join(repoRoot, 'package.json'));
  const targetVersion = rootPkg.version;
  const updated = [];

  // 1. Sync packages/cms-bridge/package.json
  const cmsBridgePath = path.join(repoRoot, 'packages/cms-bridge/package.json');
  if (fs.existsSync(cmsBridgePath)) {
    const cmsPkg = readJson(cmsBridgePath);
    cmsPkg.version = targetVersion;
    writeJson(cmsBridgePath, cmsPkg);
    updated.push('packages/cms-bridge/package.json');
  }

  // 2. Sync project.md contract (YAML frontmatter + Markdown body header)
  const projectMdPath = path.join(projectRoot, 'project.md');
  if (fs.existsSync(projectMdPath)) {
    let projectMd = fs.readFileSync(projectMdPath, 'utf8');
    projectMd = projectMd.replace(/version:\s*"[^"]+"/, `version: "${targetVersion}"`);
    projectMd = projectMd.replace(/>\s*\*\*Version\*\*:\s*[^\s\r\n]+/, `> **Version**: ${targetVersion}`);
    fs.writeFileSync(projectMdPath, projectMd, 'utf8');
    updated.push('project.md');
  }

  return { targetVersion, updated };
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isCliEntry) {
  const result = syncPackageVersions();
  console.log(`🔄 Syncing all package manifests to target version: v${result.targetVersion}...`);
  for (const file of result.updated) {
    console.log(`  ✅ Updated ${file} -> ${result.targetVersion}`);
  }
  console.log(`\n🎉 Package version synchronization complete for v${result.targetVersion}!\n`);
}
