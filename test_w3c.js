const https = require('https');
const fs = require('fs');
const url = 'https://raw.githubusercontent.com/w3c/i18n-tests/gh-pages/fonts/phetsarath/Phetsarath_OT.ttf';

https.get(url, (res) => {
    if (res.statusCode !== 200) {
        console.log('Failed:', res.statusCode);
        if (res.headers.location) {
             console.log('Redirect to:', res.headers.location);
        }
        return;
    }
    const chunks = [];
    res.on('data', c => chunks.push(c));
    res.on('end', () => {
        const buf = Buffer.concat(chunks);
        console.log('w3c Phetsarath_OT length:', buf.length);
        if (buf.length > 50000) { 
            const b64 = buf.toString('base64');
            fs.writeFileSync('./src/lib/fonts/Phetsarath.ts', `export const PhetsarathBase64 = "${b64}";\n`);
            console.log('Saved to Phetsarath.ts. Success!');
        } else {
             console.log('Font is too small:', buf.length);
        }
    });
});
