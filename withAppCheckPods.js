const { withPodfile } = require('expo/config-plugins');

// AppCheckCore imports these Objective-C dependencies from Swift.
module.exports = config => withPodfile(config, mod => {
  const podfile = mod.modResults;
  const anchor = /^([ \t]*)use_expo_modules!.*$/m;
  if (!anchor.test(podfile.contents)) throw new Error('Missing Expo Podfile target');
  for (const name of ['GoogleUtilities', 'RecaptchaInterop']) {
    const declaration = "pod '" + name + "', :modular_headers => true";
    if (!podfile.contents.includes(declaration)) {
      podfile.contents = podfile.contents.replace(anchor, '$&\n$1' + declaration);
    }
  }
  return mod;
});
