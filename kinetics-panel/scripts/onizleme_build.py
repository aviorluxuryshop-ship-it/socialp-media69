"""Claude önizleme (Artifact) için index.html'in iskeletsiz kopyasını üretir.
Kullanım: python3 scripts/onizleme_build.py <çıktı klasörü>
Diğer dosyalar (panel.css, panel.js, products.json, img/) olduğu gibi yayınlanır."""
import os, re, sys, json
src = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/panel-onizleme'
os.makedirs(out, exist_ok=True)
h = open(os.path.join(src, 'index.html'), encoding='utf-8').read()
for pat in [r'<!doctype html>\s*', r'<html[^>]*>\s*', r'<head>\s*', r'</head>\s*', r'<body>\s*', r'</body>\s*', r'</html>\s*', r'<meta charset[^>]*>\s*', r'<meta name="viewport"[^>]*>\s*']:
    h = re.sub(pat, '', h, flags=re.I)
h = h.replace('<script src="panel.js"', '<script>document.documentElement.lang="tr"</script>\n<script src="panel.js"', 1)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(h)
files = []
for root, _, fs in os.walk(src):
    for f in fs:
        p = os.path.relpath(os.path.join(root, f), src)
        if p in ('index.html', 'README.md', 'vercel.json') or p.startswith('scripts'):
            continue
        files.append(p)
print(json.dumps({p: p for p in sorted(files)}))
