const https = require('https');
const fs = require('fs');

const url = 'https://raw.githubusercontent.com/google/fonts/main/ofl/phetsarath/Phetsarath-Regular.ttf';

https.get(url, (res) => {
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
            const tsContent = `export const PhetsarathBase64 = "${base64}";\n`;
            
            fs.writeFileSync('./src/lib/fonts/Phetsarath.ts', tsContent);
            console.log('Restored Phetsarath. Length in b64:', base64.length);
        });
    }
});
