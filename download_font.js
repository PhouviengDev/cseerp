const https = require('https');
const fs = require('fs');

// Using the raw GitHub url for Noto Sans Lao Regular TTF
const fontUrl = 'https://raw.githubusercontent.com/googlefonts/noto-fonts/main/hinted/ttf/NotoSansLao/NotoSansLao-Regular.ttf';

https.get(fontUrl, (res) => {
    if (res.statusCode === 301 || res.statusCode === 302) {
        https.get(res.headers.location, handleResponse);
    } else {
        handleResponse(res);
    }

    function handleResponse(response) {
        const chunks = [];
        response.on('data', chunk => chunks.push(chunk));
        response.on('end', () => {
            const buffer = Buffer.concat(chunks);
            const base64 = buffer.toString('base64');
            const tsContent = `export const NotoSansLaoBase64 = "${base64}";\n`;
            
            if (!fs.existsSync('./src/lib/fonts')) {
                fs.mkdirSync('./src/lib/fonts', { recursive: true });
            }
            fs.writeFileSync('./src/lib/fonts/NotoSansLao.ts', tsContent);
            console.log('Font downloaded and converted. Length:', base64.length);
        });
    }
}).on('error', (e) => {
    console.error("Error downloading font:", e);
});
