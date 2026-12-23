import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Manifest = {
  display: string;
  icons: Array<{ sizes: string; type: string }>;
  name: string;
  short_name: string;
  start_url: string;
};

const manifest = JSON.parse(
  readFileSync(join(process.cwd(), 'public/manifest.json'), 'utf8'),
) as Manifest;

describe('PWA manifest', () => {
  it('declares an installable app name, start URL, and standard icon sizes', () => {
    expect(manifest.name).toBe('SwiftChain Logistics');
    expect(manifest.short_name).toBe('SwiftChain');
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sizes: '192x192', type: 'image/png' }),
        expect.objectContaining({ sizes: '512x512', type: 'image/png' }),
      ]),
    );

    for (const size of [192, 512]) {
      const image = readFileSync(join(process.cwd(), `public/icons/swiftchain-icon-${size}.png`));
      expect(image.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      expect(image.readUInt32BE(16)).toBe(size);
      expect(image.readUInt32BE(20)).toBe(size);
    }
  });
});
