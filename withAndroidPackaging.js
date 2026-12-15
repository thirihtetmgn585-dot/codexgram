const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = config => withAppBuildGradle(config, mod => {
  // OkHttp and jspecify both ship this JVM-only OSGi manifest.
  const path = 'META-INF/versions/9/OSGI-INF/MANIFEST.MF';
  const gradle = mod.modResults;
  if (!gradle.contents.includes(path)) {
    gradle.contents += `\nandroid {\n    packaging {\n        resources {\n            excludes += "${path}"\n        }\n    }\n}\n`;
  }
  return mod;
});
