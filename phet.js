const http = require('http');
const https = require('https');
const fs = require('fs');

const urls = [
    'https://raw.githubusercontent.com/silnrsi/font-phetsarath/master/fonts/ttf/Phetsarath-Regular.ttf', 
    'http://www.phetsarath.gov.la/download/font/Phetsarath_OT.ttf',
    'https://lao-dictionary.com/fonts/Phetsarath_OT.ttf'
];

async function checkUrl(urlStr) {
    return new Promise((resolve) => {
        const client = urlStr.startsWith('https') ? https : http;
        const options = { rejectUnauthorized: false };
        client.get(urlStr, options, (res) => {
            if (res.statusCode === 200) {
                const chunks = [];
                res.on('data', c => chunks.push(c));
                res.on('end', () => resolve({ buffer: Buffer.concat(chunks) }));
            } else if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
               checkUrl(res.headers.location).then(resolve);
            } else {
                resolve(null);
            }
        }).on('error', () => resolve(null));
    });
}

(async () => {
    for (const url of urls) {
        console.log('Trying:', url);
        const result = await checkUrl(url);
        if (result && result.buffer.length > 80000) { // Should be full Latin + Lao (~124KB)
            const b64 = result.buffer.toString('base64');
            const ts = `export const PhetsarathBase64 = "${b64}";\n`;
            fs.writeFileSync('./src/lib/fonts/Phetsarath.ts', ts);
            console.log('Success!', url, result.buffer.length);
            return;
        } else if (result) {
            console.log('Found but too small (subsetted?):', result.buffer.length);
        }
    }
    console.log('Failed all');
})();
