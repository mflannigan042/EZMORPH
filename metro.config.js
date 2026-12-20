// Sentry's Metro serializer stamps a Debug ID on every bundle and source map,
// which is how Sentry matches a production stack trace to the right map.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
