import urllib.request
import base64

urls = [
    'https://fontlibrary.org/assets/fonts/phetsarath/eeb02d765fe658fbff5bd48c4ae4b8cc/8da897c8d9c2ab870198031d2346ed8c/PhetsarathRegular.ttf',
    'https://lao-dictionary.com/fonts/Phetsarath_OT.ttf',
    'http://www.phetsarath.gov.la/download/font/Phetsarath_OT.ttf'
]

req_headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
}

for url in urls:
    print(f"Trying {url}")
    try:
        req = urllib.request.Request(url, headers=req_headers)
        with urllib.request.urlopen(req, timeout=10) as response:
            data = response.read()
            if len(data) > 80000:
                b64 = base64.b64encode(data).decode('utf-8')
                with open('./src/lib/fonts/Phetsarath.ts', 'w', encoding='utf-8') as f:
                    f.write(f'export const PhetsarathBase64 = "{b64}";\n')
                print(f"Success! Downloaded {len(data)} bytes")
                exit(0)
            else:
                print(f"Too small: {len(data)}")
    except Exception as e:
        print(f"Error: {e}")

print("Failed all")
