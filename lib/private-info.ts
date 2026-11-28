export function privateInfoFromEnv(env: Record<string, string | undefined>) {
    return {
        groom: {
            name: env.PRIVATE_GROOM_NAME || '신랑',
            firstName: env.PRIVATE_GROOM_FIRST_NAME || '신랑',
            phone: env.PRIVATE_GROOM_PHONE || '010-****-****',
            parents: {
                mother: {
                    name: env.PRIVATE_GROOM_MOTHER_NAME || '어머니',
                    phone: env.PRIVATE_GROOM_MOTHER_PHONE || '010-****-****'
                },
                relation: '아들'
            }
        },
        bride: {
            name: env.PRIVATE_BRIDE_NAME || '신부',
            firstName: env.PRIVATE_BRIDE_FIRST_NAME || '신부',
            phone: env.PRIVATE_BRIDE_PHONE || '010-****-****',
            parents: {
                father: {
                    name: env.PRIVATE_BRIDE_FATHER_NAME || '아버지',
                    phone: env.PRIVATE_BRIDE_FATHER_PHONE || '010-****-****'
                },
                relation: '딸'
            }
        },
        accounts: {
            groom: [
                {
                    bank: env.PRIVATE_GROOM_MOTHER_BANK || '은행',
                    name: env.PRIVATE_GROOM_MOTHER_NAME || '어머니',
                    num: env.PRIVATE_GROOM_MOTHER_ACCOUNT || '****************'
                },
                {
                    bank: env.PRIVATE_GROOM_BANK || '은행',
                    name: env.PRIVATE_GROOM_NAME || '신랑',
                    num: env.PRIVATE_GROOM_ACCOUNT || '****************'
                }
            ],
            bride: [
                {
                    bank: env.PRIVATE_BRIDE_BANK || '은행',
                    name: env.PRIVATE_BRIDE_NAME || '신부',
                    num: env.PRIVATE_BRIDE_ACCOUNT || '****************'
                }
            ]
        },
        images: {
            hero: env.PRIVATE_IMAGE_HERO || '',
            gallery: [
                env.PRIVATE_IMAGE_GALLERY_1 || '',
                env.PRIVATE_IMAGE_GALLERY_2 || '',
                env.PRIVATE_IMAGE_GALLERY_3 || '',
                env.PRIVATE_IMAGE_GALLERY_4 || '',
                env.PRIVATE_IMAGE_GALLERY_5 || '',
                env.PRIVATE_IMAGE_GALLERY_6 || '',
                env.PRIVATE_IMAGE_GALLERY_7 || '',
                env.PRIVATE_IMAGE_GALLERY_8 || '',
                env.PRIVATE_IMAGE_GALLERY_9 || '',
                env.PRIVATE_IMAGE_GALLERY_10 || ''
            ].filter(url => url !== ''),
            closing: env.PRIVATE_IMAGE_CLOSING || ''
        }
    };
}
