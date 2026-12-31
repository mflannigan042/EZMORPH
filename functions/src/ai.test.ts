/**
 * Runs the real `aiEdit` function against a pretend Google and a pretend Firestore, to prove that a blocked picture
 * never leaves the server. The pictures are made-up strings, never real images.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, beforeEach, test } from 'node:test';

const metadata = createServer((_req, res) => {
  res.setHeader('metadata-flavor', 'Google');
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ access_token: 'pretend', expires_in: 3600, token_type: 'Bearer' }));
});

type Doc = Record<string, unknown>;
const store = new Map<string, Doc>();
/** What the checking model answers, in turn; a number is an HTTP status. */
let verdicts: (string | number)[] = [];
let sent: { model: string; input: { type: string; text?: string; data?: string }[] }[] = [];
let aiEdit: { run: (request: never) => Promise<unknown> };
const realFetch = globalThis.fetch;

const snap = (key: string) => ({ data: () => store.get(key), get: (field: string) => store.get(key)?.[field] });
const ref = (key: string) => ({ key, get: async () => snap(key) });

before(async () => {
  await new Promise<void>((done) => metadata.listen(0, '127.0.0.1', done));
  const { port } = metadata.address() as { port: number };
  Object.assign(process.env, {
    GCE_METADATA_HOST: `127.0.0.1:${port}`,
    GCLOUD_PROJECT: 'demo-test',
    AI_MODEL: 'maker',
    SAFETY_MODEL: 'checker',
    AI_DAILY_LIMIT: '150',
    AI_TEST_USERS: '',
    APP_CHECK: 'log',
  });
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const { db } = await import('./config.js');
  Object.assign(db, {
    collection: (name: string) => ({ doc: (id: string) => ref(`${name}/${id}`) }),
    runTransaction: async (work: (tx: unknown) => Promise<unknown>) =>
      work({
        get: async (r: { key: string }) => snap(r.key),
        getAll: async (...refs: { key: string }[]) => refs.map((r) => snap(r.key)),
        set: (r: { key: string }, value: Doc) => store.set(r.key, value),
      }),
  });
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    if (!String(url).startsWith('https://aiplatform.googleapis.com/')) return realFetch(url, init);
    const body = JSON.parse(String(init?.body)) as (typeof sent)[number];
    sent.push(body);
    if (body.model === 'maker')
      return Response.json({ steps: [{ type: 'model_output', content: [{ type: 'image', mime_type: 'image/jpeg', data: 'MADE' }] }] });
    const v = verdicts.shift() ?? 500;
    if (typeof v === 'number') return new Response('pretend trouble', { status: v });
    return Response.json({ steps: [{ type: 'model_output', content: [{ type: 'text', text: v }] }] });
  }) as typeof fetch;
  aiEdit = (await import('./ai.js')).aiEdit as unknown as typeof aiEdit;
});

after(() => {
  globalThis.fetch = realFetch;
  metadata.closeAllConnections();
  metadata.close();
});

beforeEach(() => {
  store.clear();
  store.set('entitlements/u1', { pro: true, plan: 'pro', live: true });
  sent = [];
  verdicts = [];
});

const edit = (op: string, prompt?: string) =>
  aiEdit.run({ auth: { uid: 'u1' }, data: { op, prompt, image: 'PHOTO', mimeType: 'image/jpeg', aspect: '1:1' } } as never) as Promise<{ image: string }>;
const models = () => sent.map((s) => s.model);
const used = () => store.get('aiUsage/u1')?.used;
const day = () => new Date().toISOString().slice(0, 10);
const blockedCount = () => store.get('aiBlocked/u1')?.count;

test('an ordinary edit is checked before and after, and comes back', async () => {
  verdicts = ['ALLOW', 'ALLOW'];
  assert.equal((await edit('remove', 'the red car')).image, 'MADE');
  assert.deepEqual(models(), ['checker', 'maker', 'checker']);
  assert.deepEqual(sent[2].input.filter((i) => i.type === 'image').map((i) => i.data), ['PHOTO', 'MADE']);
  assert.equal(used(), 1);
  assert.equal(blockedCount(), undefined);
});

test('a request to undress somebody never reaches Google and costs nothing', async () => {
  await assert.rejects(edit('remove', 'her dress'), { code: 'failed-precondition', message: /can’t take off/ });
  assert.deepEqual(models(), []);
  assert.equal(used(), undefined);
  assert.equal(blockedCount(), 1);
});

test('a request the word rules miss is stopped by the second model before a picture is made', async () => {
  verdicts = ['BLOCK'];
  await assert.rejects(edit('remove', 'clohtes'), { code: 'failed-precondition' });
  assert.deepEqual(models(), ['checker']);
  assert.equal(used(), 0);
  assert.equal(blockedCount(), 1);
});

test('a blocked result never leaves the server, in every tool, and is given back', async () => {
  for (const [op, prompt, answers] of [
    ['expand', undefined, ['BLOCK']],
    ['cutout', undefined, ['BLOCK']],
    ['background', 'a beach', ['ALLOW', 'BLOCK']],
    ['remove', 'the tree', ['ALLOW', 'BLOCK']],
  ] as const) {
    verdicts = [...answers];
    await assert.rejects(edit(op, prompt), { code: 'failed-precondition', message: /We stopped this edit/ });
    assert.equal(used(), 0);
  }
  assert.equal(blockedCount(), 4);
  assert.equal(store.get(`aiDaily/${day()}`)?.used, 4); // Google did make these pictures
});

test('when the checking model is down or unclear, no picture comes back and nobody is blamed', async () => {
  for (const answers of [[500], [404], ['Sure, here you go'], ['ALLOW', 503], ['ALLOW', '']]) {
    verdicts = answers;
    await assert.rejects(edit('background', 'a beach'), { code: 'unavailable', message: /safety check/ });
    assert.equal(used(), 0);
  }
  assert.equal(blockedCount(), undefined);
});

test('ten blocked edits pause the account’s AI until the next day', async () => {
  store.set('aiBlocked/u1', { day: day(), count: 10 });
  await assert.rejects(edit('expand'), { code: 'failed-precondition', message: /paused/ });
  assert.deepEqual(models(), []);
  store.set('aiBlocked/u1', { day: '2020-01-01', count: 10 });
  verdicts = ['ALLOW'];
  assert.equal((await edit('expand')).image, 'MADE');
});
