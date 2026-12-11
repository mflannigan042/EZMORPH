// Pins the Firebase Android BoM for React Native Firebase.
//
// Expo SDK 58 compiles Android with Kotlin 2.2, but Firebase Android BoM 35
// (firebase-auth 25), the default in React Native Firebase v27, ships Kotlin 2.4
// metadata and fails to compile. BoM 34.19.0 is the version v27 was released on
// and builds with Kotlin 2.2. Remove this plugin once Expo uses Kotlin 2.4 or newer.
// See https://github.com/invertase/react-native-firebase/issues/9418
const { withProjectBuildGradle } = require('expo/config-plugins');

module.exports = function withFirebaseBom(config, { bom }) {
  return withProjectBuildGradle(config, (cfg) => {
    const line = `set('react-native', [versions: [firebase: [bom: '${bom}']]])`;
    if (!cfg.modResults.contents.includes(line)) {
      cfg.modResults.contents += `\nproject.ext {\n  ${line}\n}\n`;
    }
    return cfg;
  });
};
