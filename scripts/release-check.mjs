/**
 * Runs before every website deploy (`predeploy` in firebase.json) and in the Web release build workflow.
 * Stops a build that would go live without usage statistics or crash reports, or that still holds
 * source maps. Also writes dist/build.json, so the live site can be checked.
 *
 * Usage: node scripts/release-check.mjs [folder]   (the folder is `dist` when left out)
 * EZMORPH_ALLOW_UNMEASURED=1 publishes without the two services on purpose.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist';
const js = join(dir, '_expo/static/js');
if (!existsSync(js)) {
  console.error(`release-check: no web build in ${dir}/. Build the site first (docs/monitoring.md).`);
  process.exit(1);
}

const files = readdirSync(js, { recursive: true, encoding: 'utf8' });
const code = files.filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(js, f), 'utf8'));
const has = (pattern) => code.some((text) => pattern.test(text));

// The value the build was given, read where the app starts its analytics. Never printed: only its shape is.
const built = code.map((text) => /\{key:(["'`])((?:(?!\1).)*)\1,host:/.exec(text)?.[2]).find((v) => v !== undefined) ?? '';
const analytics = /^phc_[A-Za-z0-9_-]{20,}$/.test(built);
const errorReports = has(/https:\/\/[0-9a-f]{16,}@[a-z0-9.-]*sentry\.io\/\d+/);

const problems = [];
if (files.some((f) => f.endsWith('.map'))) problems.push('Source maps are still in the build and would be published.');
const missing = [
  ...(analytics ? [] : ['usage statistics (EXPO_PUBLIC_POSTHOG_KEY)']),
  ...(errorReports ? [] : ['crash reports (EXPO_PUBLIC_SENTRY_DSN)']),
];
if (built && !analytics) {
  const kind = /^ph[a-z]_/.exec(built)?.[0] ?? 'something else';
  problems.push(
    `EXPO_PUBLIC_POSTHOG_KEY is set but is not a PostHog project key (it starts with ${kind}, has ${built.length} characters${/\s|\\[nrt]/.test(built) ? ' and holds a space or line break' : ''}). It must be the phc_ key from PostHog, Project settings.`,
  );
}
if (missing.length > 0) {
  const text = `This build has no ${missing.join(' and no ')}.`;
  if (process.env.EZMORPH_ALLOW_UNMEASURED === '1') console.warn(`release-check: ${text} Allowed by EZMORPH_ALLOW_UNMEASURED.`);
  else problems.push(`${text} Use the "Web release build" workflow, or set both when building (docs/monitoring.md).`);
}

if (problems.length > 0) {
  for (const p of problems) console.error(`release-check: ${p}`);
  process.exit(1);
}
writeFileSync(join(dir, 'build.json'), `${JSON.stringify({ analytics, errorReports, checkedAt: new Date().toISOString() })}\n`);
console.log(`release-check: ready to publish (usage statistics ${analytics ? 'on' : 'off'}, crash reports ${errorReports ? 'on' : 'off'}).`);
