import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('데모의 33개 예시 설정과 공개 함수에 같은 가상 정보가 적용된다', async () => {
  const vite = await createServer({ configFile: false, envDir: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false } });
  try {
    const { demoEnv, demoInfo } = await vite.ssrLoadModule('/config/demo-info');
    assert.equal(Object.keys(demoEnv).length, 33);
    for (const [key, value] of Object.entries(demoEnv).filter(([key]) => key.startsWith('PRIVATE_'))) {
      assert.equal(value, demoEnv[key.replace('PRIVATE_', 'VITE_')]);
      if (/PHONE|ACCOUNT/.test(key)) assert.match(value, /\*/);
    }
    assert.equal(demoEnv.VITE_NAVER_MAP_CLIENT_SECRET, 'demo-only');
    const { handler } = await vite.ssrLoadModule('/netlify/functions/private-info');
    const response = await handler({ headers: {}, httpMethod: 'GET', rawUrl: 'https://bong-yul-invitation.netlify.app/api/private-info' });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(JSON.parse(response.body), demoInfo);
    assert.equal(demoInfo.groom.name, demoEnv.PRIVATE_GROOM_NAME);
    assert.equal(demoInfo.bride.phone, demoEnv.PRIVATE_BRIDE_PHONE);
  } finally {
    await vite.close();
  }
});
