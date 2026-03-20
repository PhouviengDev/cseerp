const https = require('https');

https.get('https://gwfh.mranftl.com/api/fonts/phetsarath', (res) => {
    let data = '';
    res.on('data', c => data += c);
    res.on('end', () => {
        try {
            const fontInfo = JSON.parse(data);
            const varInfo = fontInfo.variants.find(v => v.id === "regular");
            console.log('TTF URL:', varInfo.ttf);
            
            https.get(varInfo.ttf, (r2) => {
                const chunks = [];
                r2.on('data', c => chunks.push(c));
                r2.on('end', () => {
                    const buf = Buffer.concat(chunks);
                    console.log('TTF size:', buf.length);
                    if (buf.length > 50000) {
                         const fs = require('fs');
                         fs.writeFileSync('./src/lib/fonts/Phetsarath.ts', 'export const PhetsarathBase64 = "' + buf.toString('base64') + '";\n');
                         console.log('Saved Phetsarath.ts successfully');
                    } else {
                         console.log('Font subsetted, too small:', buf.length);
                    }
                });
            });
        } catch (e) {
            console.error('Failed to parse or missing info', e.message);
        }
    });
});
