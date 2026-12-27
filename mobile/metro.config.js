const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// Share pure modules and artwork. Keep Next's copy of React out of Metro.
config.watchFolders = ['lib', 'data', 'public/art', 'types', 'scripts', 'scrapers'].map((folder) =>
  path.resolve(__dirname, '..', folder),
)
config.resolver.disableHierarchicalLookup = true
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')]
module.exports = config
