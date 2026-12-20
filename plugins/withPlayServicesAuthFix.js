const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

/**
 * Forces play-services-auth to 21.3.0. Version 21.5.0 has invalid stack map
 * tables that crash R8 and kill the Gradle daemon during Android builds.
 * Also disables minify/shrink for release to avoid R8 daemon crashes from
 * invalid stack map tables in other dependencies (amazon-appstore-sdk, etc.).
 * See: https://github.com/invertase/react-native-google-signin/issues
 */
module.exports = function withPlayServicesAuthFix(config) {
  config = withAppBuildGradle(config, (cfg) => {
    const content = cfg.modResults.contents;
    let next = content;

    // Force play-services-auth to a version with valid stack map tables.
    if (!next.includes("play-services-auth:21.3.0")) {
      next = next.replace(
        /(\nandroid\s*\{)/,
        `
configurations.all {
    resolutionStrategy {
        force 'com.google.android.gms:play-services-auth:21.3.0'
    }
}
` + '$1'
      );
    }

    // Disable R8 minify/shrink for release builds to prevent daemon crashes
    // from invalid stack map tables in third-party dependencies.
    if (!next.includes('minifyEnabled false')) {
      next = next.replace(
        /(release\s*\{[^}]*?)(\})/,
        (match, body, close) => {
          if (!body.includes('minifyEnabled')) {
            return body + '        minifyEnabled false\n        shrinkResources false\n' + close;
          }
          return match;
        }
      );
    }

    cfg.modResults.contents = next;
    return cfg;
  });

  config = withGradleProperties(config, (props) => {
    props['org.gradle.jvmargs'] = '-Xmx4096m -XX:MaxMetaspaceSize=512m';
    return props;
  });

  return config;
};
