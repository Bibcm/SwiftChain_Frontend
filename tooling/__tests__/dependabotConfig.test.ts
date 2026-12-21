import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('Dependabot configuration', () => {
  it('schedules weekly npm-ecosystem updates for the pnpm workspace', () => {
    const config = readFileSync(join(process.cwd(), '.github/dependabot.yml'), 'utf8');
    const packageJson = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
      packageManager?: string;
    };

    expect(packageJson.packageManager).toMatch(/^pnpm@/);
    expect(config).toContain('package-ecosystem: npm');
    expect(config).toContain('directory: /');
    expect(config).toContain('interval: weekly');
    expect(config).toContain('day: monday');
    expect(config).toContain('pnpm-minor-and-patch');
  });
});
