const https = require('https');
const fs = require('fs');

const fontUrls = [
    'https://raw.githubusercontent.com/w3c/alreq/gh-pages/fonts/Phetsarath_OT.ttf',
    'https://raw.githubusercontent.com/HOST-Oman/scribus/ctl/phetsarath_OT.ttf'
];

function download(urlIndex) {
    if (urlIndex >= fontUrls.length) {
        console.error('All URLs failed.');
        return;
    }
    const url = fontUrls[urlIndex];
    console.log('Trying', url);
    https.get(url, (res) => {
        if (res.statusCode === 301 || res.statusCode === 302) {
            downloadFromUrl(res.headers.location);
        } else if (res.statusCode === 200) {
            handleResponse(res);
        } else {
            console.log('Status', res.statusCode, 'trying next');
            download(urlIndex + 1);
        }

        function handleResponse(response) {
            const chunks = [];
            response.on('data', chunk => chunks.push(chunk));
            response.on('end', () => {
                const buffer = Buffer.concat(chunks);
                const base64 = buffer.toString('base64');
                const tsContent = `export const NotoSansLaoBase64 = "${base64}";\n`;
                
                fs.writeFileSync('./src/lib/fonts/NotoSansLao.ts', tsContent);
                console.log('Font downloaded. Length in b64:', base64.length);
            });
        }
    }).on('error', (e) => {
        console.error("Error:", e);
        download(urlIndex + 1);
    });
}

function downloadFromUrl(url) {
    https.get(url, (res) => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
            const buffer = Buffer.concat(chunks);
            const base64 = buffer.toString('base64');
            const tsContent = `export const NotoSansLaoBase64 = "${base64}";\n`;
            
            fs.writeFileSync('./src/lib/fonts/NotoSansLao.ts', tsContent);
            console.log('Font downloaded from redirect. Length in b64:', base64.length);
        });
    });
}

download(0);
