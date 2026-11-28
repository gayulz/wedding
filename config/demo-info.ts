import { privateInfoFromEnv } from '../lib/private-info';

export const demoOrigin = 'https://bong-yul-invitation.netlify.app';

const sampleFields = {
    GROOM_NAME: '김하늘', GROOM_FIRST_NAME: '하늘', GROOM_PHONE: '010-****-**01',
    GROOM_MOTHER_NAME: '이봄', GROOM_MOTHER_PHONE: '010-****-**02',
    BRIDE_NAME: '박바다', BRIDE_FIRST_NAME: '바다', BRIDE_PHONE: '010-****-**03',
    BRIDE_FATHER_NAME: '박겨울', BRIDE_FATHER_PHONE: '010-****-**04',
    GROOM_BANK: '예시은행', GROOM_ACCOUNT: '***-****-**01',
    GROOM_MOTHER_BANK: '예시은행', GROOM_MOTHER_ACCOUNT: '***-****-**02',
    BRIDE_BANK: '예시은행', BRIDE_ACCOUNT: '***-****-**03'
};

export const demoEnv: Record<string, string> = { VITE_NAVER_MAP_CLIENT_SECRET: 'demo-only' };
for (const [field, sample] of Object.entries(sampleFields)) {
    demoEnv['VITE_' + field] = sample;
    demoEnv['PRIVATE_' + field] = sample;
}

export const demoInfo = privateInfoFromEnv(demoEnv);
