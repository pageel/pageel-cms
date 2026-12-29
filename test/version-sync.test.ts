import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkVersionSync } from '../scripts/check-version-sync.mjs';
import { syncPackageVersions } from '../scripts/sync-package-versions.mjs';

function createFixture(options: {
  rootVersion: string;
  bridgeVersion: string;
  changelogVersion: string;
  projectMd?: { frontmatterVersion: string; bodyVersion: string } | null;
}) {
  const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pageel-ver-'));
  const repoRoot = path.join(projectRoot, 'repo');
  const bridgeDir = path.join(repoRoot, 'packages', 'cms-bridge');

  fs.mkdirSync(bridgeDir, { recursive: true });
  fs.writeFileSync(
    path.join(repoRoot, 'package.json'),
    JSON.stringify({ name: 'pageel-cms', version: options.rootVersion }, null, 2) + '\n',
    'utf8'
  );
  fs.writeFileSync(
    path.join(bridgeDir, 'package.json'),
    JSON.stringify({ name: '@pageel/cms', version: options.bridgeVersion }, null, 2) + '\n',
    'utf8'
  );
  fs.writeFileSync(
    path.join(repoRoot, 'CHANGELOG.md'),
    `# Changelog\n\n## [${options.changelogVersion}] - 2026-12-29\n`,
    'utf8'
  );

  if (options.projectMd !== null && options.projectMd !== undefined) {
    fs.writeFileSync(
      path.join(projectRoot, 'project.md'),
      `---\nname: "pageel-cms"\nversion: "${options.projectMd.frontmatterVersion}"\n---\n\n# Pageel CMS\n\n> **Version**: ${options.projectMd.bodyVersion}\n> **Status**: stable\n`,
      'utf8'
    );
  }

  return { projectRoot, repoRoot };
}

describe('Monorepo Version Sync & Check Scripts', () => {
  const tempDirs: string[] = [];

  beforeEach(() => {
    tempDirs.length = 0;
  });

  afterEach(() => {
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails checkVersionSync when project.md frontmatter matches but Markdown body version mismatches', () => {
    const { projectRoot, repoRoot } = createFixture({
      rootVersion: '2.5.9',
      bridgeVersion: '2.5.9',
      changelogVersion: '2.5.9',
      projectMd: { frontmatterVersion: '2.5.9', bodyVersion: '2.5.8' },
    });
    tempDirs.push(projectRoot);

    const result = checkVersionSync(repoRoot, projectRoot);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e: string) => e.includes('body') && e.includes('2.5.8'))).toBe(true);
  });

  it('updates both YAML frontmatter and Markdown body version in project.md plus cms-bridge', () => {
    const { projectRoot, repoRoot } = createFixture({
      rootVersion: '2.5.9',
      bridgeVersion: '2.5.8',
      changelogVersion: '2.5.9',
      projectMd: { frontmatterVersion: '2.5.8', bodyVersion: '2.5.7' },
    });
    tempDirs.push(projectRoot);

    syncPackageVersions(repoRoot, projectRoot);

    const bridgePkg = JSON.parse(
      fs.readFileSync(path.join(repoRoot, 'packages', 'cms-bridge', 'package.json'), 'utf8')
    );
    const projectMd = fs.readFileSync(path.join(projectRoot, 'project.md'), 'utf8');

    expect(bridgePkg.version).toBe('2.5.9');
    expect(projectMd).toContain('version: "2.5.9"');
    expect(projectMd).toContain('> **Version**: 2.5.9');
  });

  it('passes checkVersionSync when project.md does not exist (CI runner checkout)', () => {
    const { projectRoot, repoRoot } = createFixture({
      rootVersion: '2.5.9',
      bridgeVersion: '2.5.9',
      changelogVersion: '2.5.9',
      projectMd: null,
    });
    tempDirs.push(projectRoot);

    const result = checkVersionSync(repoRoot, projectRoot);
    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('passes checkVersionSync when all targets including project.md frontmatter and body align', () => {
    const { projectRoot, repoRoot } = createFixture({
      rootVersion: '2.5.9',
      bridgeVersion: '2.5.9',
      changelogVersion: '2.5.9',
      projectMd: { frontmatterVersion: '2.5.9', bodyVersion: '2.5.9' },
    });
    tempDirs.push(projectRoot);

    const result = checkVersionSync(repoRoot, projectRoot);
    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});
