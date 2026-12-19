module.exports = {
  appId: 'com.zarif.ultron',
  productName: 'Ultron',
  copyright: 'Ultron',
  extraMetadata: {
    main: 'electron/main.cjs',
    homepage: 'https://github.com/zarifsharker4/ultron',
    author: { name: 'Zarif', email: 'zarif@ultron.local' },
  },
  directories: {
    output: 'release',
    buildResources: 'build',
  },
  files: ['dist/**/*', 'electron/**/*', 'build/icon.png', 'package.json'],
  linux: {
    target: ['AppImage', 'deb'],
    category: 'Utility',
    icon: 'build/icon.png',
    executableName: 'ultron',
    maintainer: 'Zarif <zarif@ultron.local>',
    synopsis: 'Ultron: private local AI assistant',
    artifactName: 'Ultron-${version}-linux-${arch}.${ext}',
  },
  deb: {
    priority: 'optional',
  },
  win: {
    target: ['nsis'],
    icon: 'build/icon.png',
    artifactName: 'Ultron-${version}-win-${arch}-setup.${ext}',
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
  },
};
