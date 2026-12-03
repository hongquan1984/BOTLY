const path = require('path');
const fs = require('node:fs');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const localNodeModules = path.join(projectRoot, 'node_modules');
const sharedNodeModules = path.resolve(projectRoot, '..', 'healthclues-mobile', 'node_modules');
const config = getDefaultConfig(projectRoot);
const dependencyTrees = [localNodeModules, sharedNodeModules].filter((directory) => fs.existsSync(directory));
const reactTree = dependencyTrees.find((directory) => ['react', 'react-dom'].every((name) =>
  fs.existsSync(path.join(directory, name, 'package.json')) && fs.existsSync(path.join(directory, name, 'index.js'))));
if (!reactTree) throw new Error('Nongtrai requires React and ReactDOM installed together in one dependency tree.');

const upstreamResolve = config.resolver.resolveRequest;
if (reactTree === sharedNodeModules) config.watchFolders = [...new Set([...(config.watchFolders ?? []), reactTree])];

config.resolver = {
  ...config.resolver,
  nodeModulesPaths: dependencyTrees,
  resolveRequest(context, name, platform) {
    const resolve = upstreamResolve ?? context.resolveRequest;
    if (/^(react|react-dom)(\/|$)/.test(name)) {
      // Keep Metro's platform/package-exports resolution, but use one search root
      // for React, ReactDOM and their subpaths regardless of the importing package.
      return resolve({ ...context, disableHierarchicalLookup: true, nodeModulesPaths: [reactTree], extraNodeModules: {} }, name, platform);
    }
    return resolve(context, name, platform);
  },
};

module.exports = config;
