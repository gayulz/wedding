import assert from 'node:assert/strict';
import test from 'node:test';
import {formatWithOptions} from 'node:util';

test('저장 중 인증이 끊기면 다음 요청이 다시 로그인하고 성공한 연결을 재사용한다', async t => {
  let signIns = 0;
  let verifier;
  const entry = {name: 'privacy-test-alias', message: 'privacy-test-message', password: '6734'};
  const user = {localId: 'test-writer', email: 'writer@example.invalid'};
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = new URL(url).pathname;
    if (path.endsWith('/accounts:signInWithPassword')) {
      signIns++;
      return Response.json({...user, idToken: 'test-token', refreshToken: 'test-refresh', expiresIn: '3600'});
    }
    if (path.endsWith('/accounts:lookup')) return Response.json({users: [user]});
    if (path.endsWith('/documents:commit')) {
      if (signIns === 1) {
        const {writes} = JSON.parse(options.body);
        verifier = writes.find(write => write.update.name.includes('/guestbookSecrets/')).update.fields;
        return Response.json({error: {message: 'expired'}}, {status: 401});
      }
      return Response.json({});
    }
    throw new Error('예상하지 않은 테스트 요청');
  });
  const {handleGuestbook} = await import('../server/guestbook.mjs');
  const env = {GUESTBOOK_API_KEY: 'test-key', VITE_FIREBASE_PROJECT_ID: 'demo-wedding',
    GUESTBOOK_WRITER_EMAIL: user.email, GUESTBOOK_WRITER_PASSWORD: 'test-only'};
  const post = () => handleGuestbook('POST', entry, env);
  await t.test('인증 오류 로그에는 오류 종류와 단계만 남고 하객 값은 나오지 않는다', async sub => {
    const output = [];
    for (const method of ['debug', 'info', 'log', 'warn', 'error', 'trace', 'dir', 'table']) {
      sub.mock.method(console, method, (...args) => output.push({method, args}));
    }
    assert.equal(await post(), 503);
    const hash = verifier.hash.stringValue;
    const salt = verifier.salt.stringValue;
    assert.match(hash, /^[0-9a-f]{64}$/);
    assert.match(salt, /^[0-9a-f]{32}$/);
    const text = output.map(({args}) => formatWithOptions({depth: null}, ...args)).join('\n');
    const privateFields = {alias: entry.name, message: entry.message, pin: entry.password, hash, salt};
    const exposed = Object.keys(privateFields).filter(key => text.includes(privateFields[key]));
    assert.deepEqual(exposed, []);
    assert.deepEqual(output, [{method: 'error', args: [{type: 'FirebaseError', stage: 'create'}]}]);
  });
  assert.equal(signIns, 1);
  assert.equal(await post(), 201);
  assert.equal(await post(), 201);
  assert.equal(signIns, 2);
});

test('Vercel은 지원하지 않는 메서드에 405를, 지원하는 메서드의 잘못된 본문 형식에 415를 반환한다', async t => {
  const {createServer} = await import('vite');
  const vite = await createServer({configFile: false, envDir: false, logLevel: 'silent',
    server: {middlewareMode: true, hmr: false, watch: null}});
  t.after(() => vite.close());
  const {default: handler} = await vite.ssrLoadModule('/api/guestbook.ts');
  for (const [method, headers, expected] of [
    ['GET', {}, 405], ['DELETE', {'content-type': 'text/plain'}, 405],
    ['POST', {}, 415], ['PATCH', {'content-type': 'text/plain'}, 415],
  ]) {
    const res = {setHeader() {}, status(code) { this.statusCode = code; return this; }, end() {}};
    await handler({method, headers}, res);
    assert.equal(res.statusCode, expected, method);
  }
});
