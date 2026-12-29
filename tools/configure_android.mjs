import fs from 'node:fs';
import path from 'node:path';

/**
 * Compute deterministic Android versionCode from semver (major*10000 + minor*100 + patch).
 */
export function computeVersionCode(version) {
  const parts = String(version || '1.0.0')
    .replace(/^v/i, '')
    .split(/[.+-]/)
    .map((n) => parseInt(n, 10));
  const major = Number.isFinite(parts[0]) ? parts[0] : 1;
  const minor = Number.isFinite(parts[1]) ? parts[1] : 0;
  const patch = Number.isFinite(parts[2]) ? parts[2] : 0;
  return major * 10000 + minor * 100 + patch;
}

function main() {
  const rootDir = process.cwd();
  const androidDir = path.join(rootDir, 'android');
  if (!fs.existsSync(androidDir)) {
    console.error('android/ directory not found. Run `npx cap add android` first.');
    process.exit(1);
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const versionName = pkg.version;
  const versionCode = computeVersionCode(versionName);

  // 1. Update android/app/build.gradle versionCode, versionName, and optional release signing
  const gradlePath = path.join(androidDir, 'app', 'build.gradle');
  let gradle = fs.readFileSync(gradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${versionName}"`);

  if (process.env.ANDROID_KEYSTORE_PATH && !gradle.includes('signingConfigs')) {
    const signingBlock = `
    signingConfigs {
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }
    }
    buildTypes {`;
    gradle = gradle.replace(
      /buildTypes\s*\{\s*release\s*\{/,
      `${signingBlock}\n        release {\n            signingConfig signingConfigs.release`
    );
  }
  fs.writeFileSync(gradlePath, gradle, 'utf8');

  // 2. Apply #023c40 dark teal theme colors to prevent white flash on launch
  const valuesDir = path.join(androidDir, 'app', 'src', 'main', 'res', 'values');
  const colorsPath = path.join(valuesDir, 'colors.xml');
  const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#023c40</color>
    <color name="colorPrimaryDark">#023c40</color>
    <color name="colorAccent">#2dd4bf</color>
</resources>
`;
  const launcherBgPath = path.join(valuesDir, 'ic_launcher_background.xml');
  const launcherBgXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#023c40</color>
</resources>
`;
  fs.mkdirSync(valuesDir, { recursive: true });
  fs.writeFileSync(colorsPath, colorsXml, 'utf8');
  fs.writeFileSync(launcherBgPath, launcherBgXml, 'utf8');

  // 3. Copy Bead-Wizard PNG icons into Android mipmap directories
  const icon512 = path.join(rootDir, 'public', 'icon-512.png');
  const icon192 = path.join(rootDir, 'public', 'icon-192.png');
  const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');
  const buckets = [
    { dir: 'mipmap-mdpi', src: icon192 },
    { dir: 'mipmap-hdpi', src: icon192 },
    { dir: 'mipmap-xhdpi', src: icon192 },
    { dir: 'mipmap-xxhdpi', src: icon512 },
    { dir: 'mipmap-xxxhdpi', src: icon512 },
  ];
  for (const b of buckets) {
    if (!fs.existsSync(b.src)) continue;
    const targetDir = path.join(resDir, b.dir);
    if (!fs.existsSync(targetDir)) continue;
    for (const name of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
      fs.copyFileSync(b.src, path.join(targetDir, name));
    }
  }

  console.log(`Configured Android project: versionName=${versionName}, versionCode=${versionCode}`);
}

// Run only when invoked directly
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main();
}
