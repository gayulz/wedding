import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { getApps, deleteApp } from 'firebase/app';

const React = createRequire(import.meta.url)('react');
const root = fileURLToPath(new URL('..', import.meta.url));

async function open(t) {
  const vite = await createServer({
    configFile: false, envDir: false, logLevel: 'silent',
    define: {
      'import.meta.env.VITE_FIREBASE_API_KEY': '"test-key"',
      'import.meta.env.VITE_FIREBASE_PROJECT_ID': '"test-project"',
      'import.meta.env.VITE_FIREBASE_APP_ID': '"test-app"',
      'import.meta.env.VITE_FIREBASE_AUTH_DOMAIN': '"test.example"'
    },
    resolve: { alias: { '@': root } },
    server: { middlewareMode: true, hmr: false, watch: null }
  });
  t.after(async () => {
    delete globalThis.window;
    await vite.close();
    await Promise.all(getApps().map(deleteApp));
  });
  const { demoOrigin, isDemo } = await vite.ssrLoadModule('/config/demo-info');
  assert.equal(isDemo, false);
  globalThis.window = Object.assign(new EventTarget(), { location: { origin: demoOrigin } });
  vite.moduleGraph.invalidateAll();
  return vite;
}

test('데모 방명록은 브라우저에서 작성하고 처음 정한 비밀번호로만 수정한다', async t => {
  const vite = await open(t);
  t.mock.method(globalThis, 'fetch', () => assert.fail('데모에서 요청을 보냈습니다.'));
  // 서버 렌더링 사이에도 입력값을 유지해 실제 버튼과 입력창의 이벤트를 호출한다.
  const { useState } = React;
  const state = [];
  let index;
  t.mock.method(React, 'useState', initial => {
    if (index === undefined) return useState(initial);
    const i = index++;
    if (!(i in state)) state[i] = initial;
    return [state[i], value => { state[i] = typeof value === 'function' ? value(state[i]) : value; }];
  });
  const { default: Guestbook } = await vite.ssrLoadModule('/components/Guestbook.tsx');

  function render() {
    const props = [];
    function visit(node) {
      if (!React.isValidElement(node)) return;
      props.push(node.props);
      React.Children.forEach(node.props.children, visit);
    }
    function Screen() {
      index = 0;
      const view = Guestbook({});
      index = undefined;
      visit(view);
      return view;
    }
    const html = renderToStaticMarkup(React.createElement(Screen));
    const click = label => props.find(p => p.children === label || p['aria-label'] === label)
      .onClick({ stopPropagation() {} });
    const type = (...values) => props.filter(p => p.onChange)
      .forEach((p, i) => p.onChange({ target: { value: values[i] } }));
    return { html, click, type };
  }

  render().click('메시지 남기기');
  render().type('하객', '0012', '첫 축하 글');
  await render().click('작성 완료');
  assert.match(render().html, /첫 축하 글/);
  render().click('방명록 글 수정');
  render().type('1234', '수정한 글');
  await render().click('수정 완료');
  assert.match(render().html, /비밀번호가 일치하지 않습니다/);
  assert.match(render().html, /첫 축하 글/);
  render().click('확인');
  render().type('0012', '수정한 글');
  await render().click('수정 완료');
  assert.doesNotMatch(render().html, /첫 축하 글/);
  assert.match(render().html, /수정한 글/);
  assert.equal(globalThis.fetch.mock.callCount(), 0);
});

test('같은 Firebase 설정으로 열어도 데모 주소에서만 초기화를 건너뛰고 체험 안내를 표시한다', async t => {
  const vite = await open(t);
  const notice = '데모입니다. 입력한 내용은 저장되거나 전송되지 않습니다.';
  for (const demo of [true, false]) {
    if (!demo) {
      window.location.origin = 'https://wedding.example';
      vite.moduleGraph.invalidateAll();
    }
    const { db, auth, setupMessage } = await vite.ssrLoadModule('/lib/firebase');
    if (demo) {
      assert.equal(db, null);
      assert.equal(auth, null);
    } else {
      assert.ok(db);
      assert.ok(auth);
    }
    assert.equal(getApps().length, demo ? 0 : 1);

    const { WeddingDataProvider } = await vite.ssrLoadModule('/hooks/useWeddingData.tsx');
    for (const [page, label] of [['Rsvp', '참석 의사 체크하기'], ['Guestbook', '메시지 남기기']]) {
      const { default: Page } = await vite.ssrLoadModule('/components/' + page + '.tsx');
      const html = renderToStaticMarkup(React.createElement(WeddingDataProvider, null, React.createElement(Page)));
      assert.equal(html.includes(notice), demo, page);
      assert.match(html, new RegExp('<button[^>]*>' + label + '</button>'));
      assert.doesNotMatch(html, /<button[^>]*disabled/);
      if (demo && page === 'Guestbook') {
        assert.equal(html.match(/From /g)?.length, 3);
        assert.doesNotMatch(html, /방명록 글 수정/);
      }
    }
    if (demo) {
      const { default: Admin } = await vite.ssrLoadModule('/components/Admin/AdminPage.tsx');
      const html = renderToStaticMarkup(React.createElement(Admin));
      assert.match(html, /<button[^>]*disabled/);
      assert.ok(html.includes(setupMessage));
    }
  }
});
