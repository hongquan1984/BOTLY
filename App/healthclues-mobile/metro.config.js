const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
const skyStoryRoot = path.resolve(__dirname, '..', 'SkyStory');
config.watchFolders = [...new Set([...(config.watchFolders ?? []), skyStoryRoot])];
const previousResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  const resolve = previousResolve ?? context.resolveRequest;
  // Babel also emits package imports such as @babel/runtime and react-native-web subpaths.
  if (context.originModulePath.startsWith(skyStoryRoot + path.sep) && !name.startsWith('.') && !path.isAbsolute(name)) {
    return resolve({
      ...context, disableHierarchicalLookup: true, nodeModulesPaths: [path.join(__dirname, 'node_modules')],
      extraNodeModules: {},
    }, name, platform);
  }
  return resolve(context, name, platform);
};

// Register 3D model asset extensions so Metro can bundle .glb and .gltf
if (!config.resolver.assetExts.includes('glb')) {
  config.resolver.assetExts.push('glb');
}
if (!config.resolver.assetExts.includes('gltf')) {
  config.resolver.assetExts.push('gltf');
}
if (!config.resolver.assetExts.includes('bin')) {
  config.resolver.assetExts.push('bin');
}

// Strictly block all dist* export folders, temp folders, and native build trees
const escapePath = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
config.resolver.blockList = [
  new RegExp(`^${escapePath(path.resolve(__dirname))}[/\\\\]dist.*`),
  new RegExp(`^${escapePath(path.resolve(__dirname, '.tmp'))}.*`),
  new RegExp(`^${escapePath(path.resolve(__dirname, '.export-archive'))}.*`),
  new RegExp(`^${escapePath(path.resolve(__dirname, 'android/app/build'))}.*`),
  new RegExp(`^${escapePath(path.resolve(__dirname, 'android/build'))}.*`),
  new RegExp(`^${escapePath(path.resolve(__dirname, 'android/.gradle'))}.*`),
  new RegExp(`^${escapePath(path.resolve(__dirname, 'ios/build'))}.*`),
  new RegExp(`^${escapePath(path.resolve(__dirname, 'ios/Pods'))}.*`),
];

module.exports = config;
