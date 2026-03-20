const fs = require('fs');

try {
    const path = 'C:\\Windows\\Fonts\\LaoUI.ttf';
    const buffer = fs.readFileSync(path);
    const base64 = buffer.toString('base64');
    const tsContent = `export const PhetsarathBase64 = "${base64}";\n`;
    fs.writeFileSync('./src/lib/fonts/Phetsarath.ts', tsContent);
    console.log('Successfully extracted LaoUI.ttf to Phetsarath.ts. Base64 length:', base64.length);
} catch (e) {
    console.error('Error:', e);
}
