import { demoInfo, demoOrigin } from '../../config/demo-info';
import { privateInfoFromEnv } from '../../lib/private-info';
import { Handler, HandlerEvent, HandlerContext } from '@netlify/functions';

/**
 * [NEW] Netlify Functions용 민감정보 제공 API
 * 
 * 전화번호, 계좌번호, 이름 등 개인정보를 서버에서만 제공합니다.
 * 이 정보들은 환경변수로 관리되어 Git에 노출되지 않습니다.
 * 
 * @author gayul.kim
 * @since 2026-01-31
 */

// CORS 허용 도메인
const ALLOWED_ORIGINS = [
    'https://wedding-gayul.netlify.app',
    'https://bong-yul-invitation.netlify.app',
    'https://wedding-flax-iota.vercel.app',
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:5173'
];

export const handler: Handler = async (event: HandlerEvent, context: HandlerContext) => {
    const origin = event.headers.origin || '';

    // CORS 헤더 설정
    const headers: Record<string, string> = {
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Cache-Control': 's-maxage=300, stale-while-revalidate'
    };

    if (ALLOWED_ORIGINS.includes(origin)) {
        headers['Access-Control-Allow-Origin'] = origin;
    }

    // Preflight 요청 처리
    if (event.httpMethod === 'OPTIONS') {
        return {
            statusCode: 200,
            headers,
            body: ''
        };
    }

    // GET 요청만 허용
    if (event.httpMethod !== 'GET') {
        return {
            statusCode: 405,
            headers,
            body: JSON.stringify({ error: 'Method not allowed' })
        };
    }

    // 환경변수에서 민감정보 로드
    const demo = process.env.URL === demoOrigin || event.rawUrl?.startsWith(demoOrigin + '/');
    const privateInfo = demo ? demoInfo : privateInfoFromEnv(process.env);

    return {
        statusCode: 200,
        headers,
        body: JSON.stringify(privateInfo)
    };
};
