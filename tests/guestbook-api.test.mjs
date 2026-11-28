import assert from 'node:assert/strict';
import test from 'node:test';

test('저장 중 인증이 끊기면 다음 요청이 다시 로그인하고 성공한 연결을 재사용한다', async t => {
  let signIns = 0;
  const user = {localId: 'test-writer', email: 'writer@example.invalid'};
  t.mock.method(globalThis, 'fetch', async url => {
    const path = new URL(url).pathname;
    if (path.endsWith('/accounts:signInWithPassword')) {
      signIns++;
      return Response.json({...user, idToken: 'test-token', refreshToken: 'test-refresh', expiresIn: '3600'});
    }
    if (path.endsWith('/accounts:lookup')) return Response.json({users: [user]});
    if (path.endsWith('/documents:commit')) {
      if (signIns === 1) return Response.json({error: {message: 'expired'}}, {status: 401});
      return Response.json({});
    }
    throw new Error('예상하지 않은 테스트 요청');
  });
  const {handleGuestbook} = await import('../server/guestbook.mjs');
  const env = {GUESTBOOK_API_KEY: 'test-key', VITE_FIREBASE_PROJECT_ID: 'demo-wedding',
    GUESTBOOK_WRITER_EMAIL: user.email, GUESTBOOK_WRITER_PASSWORD: 'test-only'};
  const post = () => handleGuestbook('POST', {name: 'sample', message: 'sample', password: '0000'}, env);
  assert.equal(await post(), 503);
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
