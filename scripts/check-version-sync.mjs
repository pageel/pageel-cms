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

export function checkVersionSync(repoRoot = defaultRepoRoot, projectRoot = defaultProjectRoot) {
  const rootPkg = readJson(path.join(repoRoot, 'package.json'));
  const cmsBridgePkg = readJson(path.join(repoRoot, 'packages/cms-bridge/package.json'));

  const targetVersion = rootPkg.version;
  const errors = [];

  // 1. Check packages/cms-bridge/package.json
  if (cmsBridgePkg.version !== targetVersion) {
    errors.push(`❌ packages/cms-bridge/package.json version "${cmsBridgePkg.version}" does not match root version "${targetVersion}".`);
  }

  // 2. Check project.md (if present — skipped safely on CI runner checkout)
  const projectMdPath = path.join(projectRoot, 'project.md');
  if (fs.existsSync(projectMdPath)) {
    const projectMd = fs.readFileSync(projectMdPath, 'utf8');
    const frontmatterMatch = projectMd.match(/version:\s*"([^"]+)"/);
    if (frontmatterMatch && frontmatterMatch[1] !== targetVersion) {
      errors.push(`❌ project.md frontmatter version "${frontmatterMatch[1]}" does not match root version "${targetVersion}".`);
    }

    const bodyMatch = projectMd.match(/>\s*\*\*Version\*\*:\s*([^\s\r\n]+)/);
    if (bodyMatch && bodyMatch[1] !== targetVersion) {
      errors.push(`❌ project.md body version "${bodyMatch[1]}" does not match root version "${targetVersion}".`);
    }
  }

  // 3. Check CHANGELOG.md section
  const changelogPath = path.join(repoRoot, 'CHANGELOG.md');
  if (fs.existsSync(changelogPath)) {
    const changelog = fs.readFileSync(changelogPath, 'utf8');
    if (!changelog.includes(`## [${targetVersion}]`)) {
      errors.push(`⚠️ CHANGELOG.md is missing release header section "## [${targetVersion}]".`);
    }
  }

  return {
    ok: errors.length === 0,
    targetVersion,
    errors,
  };
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isCliEntry) {
  const result = checkVersionSync();
  console.log(`🔍 Checking Version Sync against root package.json version: v${result.targetVersion}...`);

  if (!result.ok) {
    console.error('\n🚨 Version Synchronization Audit Failed:');
    for (const err of result.errors) {
      console.error(`  ${err}`);
    }
    console.error('\n👉 Run "npm run version:sync" to automatically sync package versions.\n');
    process.exit(1);
  }

  console.log('✅ Version Synchronization Check Passed! All release targets aligned.\n');
}
