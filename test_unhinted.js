const https = require('https');
const fs = require('fs');
const url = 'https://raw.githubusercontent.com/googlefonts/noto-fonts/main/unhinted/ttf/NotoSansLao/NotoSansLao-Regular.ttf';

https.get(url, (res) => {
    const chunks = [];
    res.on('data', c => chunks.push(c));
    res.on('end', () => {
        const buf = Buffer.concat(chunks);
        console.log('Unhinted NotoSansLao length:', buf.length);
        if (buf.length > 50000) { // If > 50KB, probably has Latin
            const b64 = buf.toString('base64');
            fs.writeFileSync('./src/lib/fonts/Phetsarath.ts', `export const PhetsarathBase64 = "${b64}";\n`);
            console.log('Saved to Phetsarath.ts to fulfill PDF requirement.');
        } else {
             // Less than 50KB -> Subsetted.
             console.log('Font is too small, likely subsetted.');
        }
    });
});
