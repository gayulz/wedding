import guestbook from '../netlify/functions/guestbook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setting, rsvpId } from '../lib/settings.mjs';
import { makeVerifier, verifyPin, handleGuestbook } from '../server/guestbook.mjs';

test('빈 값과 예제 키는 기능을 끈다', () => {
  for (const input of [undefined, '', '  ', 'your_api_key']) assert.equal(setting(input), '');
  assert.equal(setting(' example '), 'example');
});
test('같은 브라우저 계정과 같은 응답자만 같은 문서에 저장한다', async () => {
  const id = await rsvpId('one', 'sample', '0000');
  assert.equal(id, await rsvpId('one', 'sample', '0000'));
  assert.notEqual(id, await rsvpId('two', 'sample', '0000'));
  assert.notEqual(id, await rsvpId('one', 'other', '0000'));
});
test('같은 PIN에도 다른 salt를 쓰고 입력과 일치할 때만 승인한다', async () => {
  const a = await makeVerifier('0000'), b = await makeVerifier('0000');
  assert.notEqual(a.hash, b.hash);
  assert.equal(await verifyPin('0000', a), true);
  assert.equal(await verifyPin('0001', a), false);
});
test('서버 설정이나 유효한 입력 없이 저장하지 않는다', async () => {
  const valid = {name:'sample', password:'0000', message:'test'};
  assert.equal(await handleGuestbook('GET', valid, {}), 405);
  assert.equal(await handleGuestbook('POST', {...valid, password:'12'}, {}), 400);
  assert.equal(await handleGuestbook('PATCH', {...valid, id:'a/b'}, {}), 400);
  assert.equal(await handleGuestbook('POST', valid, {}), 503);
});
test('청첩장과 감사 화면이 동일한 방명록을 사용한다', () => {
  for (const page of ['MainContent','ThankYou'])
    assert.match(readFileSync(new URL('../components/'+page+'.tsx', import.meta.url),'utf8'), /<Guestbook\s/);
});

test('공개 함수가 잘못된 요청에 실패 상태를 돌려주고 응답 캐시를 끈다', async () => {
  for (const [method, type, body, status] of [
    ['GET','application/json', undefined,405],
    ['POST','text/plain','{}',415],
    ['POST','application/json','{',400],
    ['PATCH','application/json','{}',400],
  ]) {
    const request = new Request('http://localhost/api/guestbook', {method, headers:{'content-type':type}, body});
    const response = await guestbook(request);
    assert.equal(response.status,status);
    assert.equal(response.headers.get('cache-control'),'no-store');
  }
});

test('환경변수가 없는 포크의 실제 화면은 기능별 안내를 표시한다', async () => {
  const { createServer } = await import('vite');
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { fileURLToPath } = await import('node:url');
  const root = fileURLToPath(new URL('..', import.meta.url));
  const vite = await createServer({configFile:false, envDir:false, logLevel:'silent',
    define:{'import.meta.env': '{}'}, resolve:{alias:{'@':root}},
    server:{middlewareMode:true, hmr:false, watch:null}});
  try {
    const { WeddingDataProvider } = await vite.ssrLoadModule('/hooks/useWeddingData.tsx');
    for (const [component, hint] of [
      ['Admin/AdminPage','사이트 설정'], ['Rsvp','사이트 설정'], ['Guestbook','사이트 설정'],
      ['Location','지도 키가 설정되지 않았습니다'], ['ShareButton','공유 키가 설정되지 않았습니다'],
    ]) {
      const { default: Page } = await vite.ssrLoadModule('/components/'+component+'.tsx');
      const html = renderToStaticMarkup(createElement(WeddingDataProvider,null,createElement(Page)));
      assert.ok(html.includes(hint), component);
      assert.match(html, /<button[^>]* disabled/, component);
    }
  } finally { await vite.close(); }
});
