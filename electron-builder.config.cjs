module.exports = {
  appId: 'com.zarif.ultron',
  productName: 'Ultron',
  copyright: 'Ultron',
  directories: {
    output: 'release',
    buildResources: 'build',
  },
  files: ['dist/**/*', 'electron/**/*', 'build/icon.png', 'package.json'],
  extraMetadata: {
    main: 'electron/main.cjs',
  },
  linux: {
    target: ['AppImage', 'dir'],
    category: 'Utility',
    icon: 'build/icon.png',
    executableName: 'ultron',
    artifactName: 'Ultron-${version}-linux-${arch}.${ext}',
  },
  win: {
    target: ['portable'],
    icon: 'build/icon.png',
    artifactName: 'Ultron-${version}-win-${arch}.${ext}',
  },
};
