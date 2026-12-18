import Head from 'expo-router/head';

import { SITE_URL } from '@/constants/legal';
import { pageMeta } from '@/content/pageMeta';

/**
 * Sets the tab title, description, canonical link and share tags for a public page. The same text is
 * written into a static copy of the page at export time (`scripts/seo-pages.mjs`), so search engines
 * and link previews that don't run JavaScript see it too.
 */
export function PageHead({ path }: { path: string }) {
  const meta = pageMeta(path);
  const url = `${SITE_URL}${path}`;
  return (
    <Head>
      <title>{meta.title}</title>
      <meta name="description" content={meta.description} />
      <link rel="canonical" href={url} />
      <meta property="og:title" content={meta.title} />
      <meta property="og:description" content={meta.description} />
      <meta property="og:url" content={url} />
    </Head>
  );
}
