#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('=== Building Native Linux Standalone Executable for Linux Game Launcher v1.0 ===');

const projectDir = __dirname;
const electronDistDir = path.join(projectDir, 'node_modules', 'electron', 'dist');
const outputDir = path.join(projectDir, 'dist', 'linux-game-launcher');
const resourcesAppDir = path.join(outputDir, 'resources', 'app');

if (!fs.existsSync(electronDistDir)) {
  console.error('Error: Electron dist directory not found at:', electronDistDir);
  process.exit(1);
}

// 1. Clean output directory
if (fs.existsSync(outputDir)) {
  console.log('Cleaning previous build at:', outputDir);
  fs.rmSync(outputDir, { recursive: true, force: true });
}

fs.mkdirSync(outputDir, { recursive: true });

// 2. Copy Electron distribution files
console.log('Copying native Electron binaries and runtime...');
fs.cpSync(electronDistDir, outputDir, { recursive: true });

// 3. Rename executable 'electron' to 'linux-game-launcher'
const originalBinary = path.join(outputDir, 'electron');
const targetBinary = path.join(outputDir, 'linux-game-launcher');
if (fs.existsSync(originalBinary)) {
  fs.renameSync(originalBinary, targetBinary);
}

// 4. Create resources/app directory and copy source files
console.log('Packaging app bundle into resources/app...');
fs.mkdirSync(resourcesAppDir, { recursive: true });

const filesToCopy = ['main.js', 'preload.js', 'index.html', 'package.json', 'arcade_database.json'];
filesToCopy.forEach(file => {
  const src = path.join(projectDir, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(resourcesAppDir, file));
  }
});

const srcDir = path.join(projectDir, 'src');
if (fs.existsSync(srcDir)) {
  const destSrcDir = path.join(resourcesAppDir, 'src');
  fs.cpSync(srcDir, destSrcDir, { recursive: true });
}

const assetsDir = path.join(projectDir, 'assets');
if (fs.existsSync(assetsDir)) {
  const destAssetsDir = path.join(resourcesAppDir, 'assets');
  fs.cpSync(assetsDir, destAssetsDir, { recursive: true });
}

const presetListSrc = path.join(projectDir, 'RESEARCH', 'playstation_bestsellers_list.txt');
if (fs.existsSync(presetListSrc)) {
  const presetDestDir = path.join(resourcesAppDir, 'RESEARCH');
  fs.mkdirSync(presetDestDir, { recursive: true });
  fs.copyFileSync(presetListSrc, path.join(presetDestDir, 'playstation_bestsellers_list.txt'));
}

// 5. Ensure execution permissions
fs.chmodSync(targetBinary, 0o755);

// 6. Create root launcher wrapper: linux-game-launcher
const rootLauncherScript = path.join(projectDir, 'linux-game-launcher');
const launcherContent = `#!/usr/bin/env bash
# Linux Game Launcher v1.0 - Native Linux Launcher
SCRIPT_DIR="$(cd "$(dirname "$(readlink -f "\${BASH_SOURCE[0]}")")" && pwd)"
exec "$SCRIPT_DIR/dist/linux-game-launcher/linux-game-launcher" "$@"
`;

fs.writeFileSync(rootLauncherScript, launcherContent, { mode: 0o755 });

console.log('✓ Successfully built native Linux standalone package at:');
console.log(`  ${outputDir}`);
console.log('✓ Native executable created:');
console.log(`  ${rootLauncherScript}`);
console.log('Done!');

