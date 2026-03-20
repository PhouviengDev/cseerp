const https = require('https');
const http = require('http');
const fs = require('fs');

const fontUrls = [
    'https://fontlibrary.org/assets/fonts/phetsarath/eeb02d765fe658fbff5bd48c4ae4b8cc/8da897c8d9c2ab870198031d2346ed8c/PhetsarathRegular.ttf',
    'https://lao-dictionary.com/fonts/Phetsarath_OT.ttf',
    'http://www.phetsarath.gov.la/download/font/Phetsarath_OT.ttf'
];

async function tryDownload(urlStr) {
    return new Promise((resolve) => {
        const client = urlStr.startsWith('https') ? https : http;
        const req = client.get(urlStr, {
            rejectUnauthorized: false,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        }, (res) => {
            if (res.statusCode === 200) {
                const chunks = [];
                res.on('data', c => chunks.push(c));
                res.on('end', () => resolve(Buffer.concat(chunks)));
            } else if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                tryDownload(res.headers.location).then(resolve);
            } else {
                console.log('Status HTTP', res.statusCode);
                resolve(null);
            }
        });
        req.on('error', (e) => {
            console.log('Error', e.message);
            resolve(null);
        });
    });
}

(async () => {
    for (const url of fontUrls) {
        console.log('Trying:', url);
        const buf = await tryDownload(url);
        if (buf && buf.length > 80000) { // Should be ~129KB
            const b64 = buf.toString('base64');
            fs.writeFileSync('./src/lib/fonts/Phetsarath.ts', `export const PhetsarathBase64 = "${b64}";\n`);
            console.log('Success! Downloaded complete Phetsarath. Size:', buf.length);
            return;
        } else if (buf) {
            console.log('Font was too small (subsetted?):', buf.length);
        }
    }
    console.log('Failed to download full TTF from all sources.');
})();
