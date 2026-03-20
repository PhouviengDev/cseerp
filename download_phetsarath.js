const https = require('https');
const fs = require('fs');

const url = 'https://fontlibrary.org/assets/fonts/phetsarath/eeb02d765fe658fbff5bd48c4ae4b8cc/8da897c8d9c2ab870198031d2346ed8c/PhetsarathRegular.ttf';

https.get(url, (res) => {
    if (res.statusCode !== 200) {
        console.log('Failed:', res.statusCode);
        return;
    }
    const chunks = [];
    res.on('data', c => chunks.push(c));
    res.on('end', () => {
        const buf = Buffer.concat(chunks);
        fs.writeFileSync('./src/lib/fonts/NotoSansLao.ts', 'export const NotoSansLaoBase64 = "' + buf.toString('base64') + '";\n');
        console.log('Downloaded Phetsarath! Size b64:', buf.toString('base64').length);
    });
}).on('error', console.error);
