"""Split the monolithic index.html of the 6.2.1 APK into separate web assets.

usage: python3 prepare_assets.py <orig_index.html> <web_out_dir>

- textures (base64 JPEG in window.__ASSETS.tex) -> tex/<name>_<kind>.webp
  diffuse: max 512 (国风模式本来就会缩到 384 再调色), normal/ao: 512
- GLB models (base64 in window.__ASSETS.glb) -> glb/<name>.glb, embedded images re-encoded to <=512 webp
- writes js/assets-manifest.js describing the files
- three.js / css / game code are written to *.orig.* for reference (game.js is maintained by hand)
"""
import base64, io, json, os, re, struct, sys
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
h = open(src, encoding='utf-8').read()
os.makedirs(f'{out}/tex', exist_ok=True); os.makedirs(f'{out}/glb', exist_ok=True); os.makedirs(f'{out}/js', exist_ok=True)
scripts = [(m.end(), h.find('</script>', m.end())) for m in re.finditer(r'<script>', h)]
if len(scripts) != 3:
    raise SystemExit(f'expected 3 inline scripts, got {len(scripts)}')
assets_js = h[scripts[1][0]:scripts[1][1]].strip()
pre = 'window.__ASSETS='
if not assets_js.startswith(pre):
    raise SystemExit('assets script prefix changed')
A = json.loads(assets_js[len(pre):].rstrip(';'))

def enc_webp(im, size, q, lossless=False):
    if max(im.size) > size:
        im = im.resize((size, size), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=q, method=6, lossless=lossless)
    return b.getvalue(), im.size

manifest = {'tex': {}, 'glb': {}, 'credit': A.get('credit', '')}
stats = []
for name, kinds in A['tex'].items():
    manifest['tex'][name] = {}
    for kind, data in kinds.items():
        m = re.match(r'data:image/\w+;base64,', data)
        raw = base64.b64decode(data[m.end():])
        im = Image.open(io.BytesIO(raw)).convert('RGB')
        q = 82 if kind == 'd' else 80
        webp, sz = enc_webp(im, 512, q)
        fn = f'tex/{name}_{kind}.webp'
        open(f'{out}/{fn}', 'wb').write(webp)
        manifest['tex'][name][kind] = fn
        stats.append((fn, len(raw), len(webp), im.size, sz))

def rewrite_glb(raw, max_size=512):
    magic, ver, total = struct.unpack_from('<III', raw, 0)
    off, J, BIN = 12, None, None
    while off < len(raw):
        ln, ty = struct.unpack_from('<II', raw, off); off += 8
        if ty == 0x4E4F534A: J = json.loads(raw[off:off+ln].decode())
        elif ty == 0x004E4942: BIN = raw[off:off+ln]
        off += ln
    views = J['bufferViews']
    blobs = []  # rebuilt per bufferView
    img_views = {im['bufferView']: i for i, im in enumerate(J.get('images', [])) if 'bufferView' in im}
    for vi, bv in enumerate(views):
        s = bv.get('byteOffset', 0); data = BIN[s:s+bv['byteLength']]
        if vi in img_views:
            im = Image.open(io.BytesIO(data))
            mode = 'RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB'
            im = im.convert(mode)
            webp, _ = enc_webp(im, max_size, 80)
            data = webp
            J['images'][img_views[vi]]['mimeType'] = 'image/webp'
        blobs.append(data)
    newbin = bytearray()
    for vi, data in enumerate(blobs):
        while len(newbin) % 4: newbin.append(0)
        views[vi]['byteOffset'] = len(newbin); views[vi]['byteLength'] = len(data)
        newbin += data
    while len(newbin) % 4: newbin.append(0)
    J['buffers'] = [{'byteLength': len(newbin)}]
    js = json.dumps(J, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    body = struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(newbin), 0x004E4942) + bytes(newbin)
    return struct.pack('<III', 0x46546C67, 2, 12 + len(body)) + body

for name, b64 in A['glb'].items():
    raw = base64.b64decode(b64)
    new = rewrite_glb(raw)
    fn = f'glb/{name}.glb'
    open(f'{out}/{fn}', 'wb').write(new)
    manifest['glb'][name] = fn
    stats.append((fn, len(raw), len(new), '', ''))

open(f'{out}/js/assets-manifest.js', 'w').write('window.__ASSET_FILES=' + json.dumps(manifest, ensure_ascii=False) + ';\n')
tot0 = sum(s[1] for s in stats); tot1 = sum(s[2] for s in stats)
for s in stats: print(*s)
print('TOTAL raw', tot0, '->', tot1)
