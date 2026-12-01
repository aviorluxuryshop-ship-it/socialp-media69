import re, json, os, sys
src = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/onizleme'; os.makedirs(out, exist_ok=True)
h = open(src + '/index.html', encoding='utf-8').read()
for pat in [r'<!doctype html>\s*', r'<html[^>]*>\s*', r'<head>\s*', r'</head>\s*', r'<body>\s*', r'</body>\s*', r'</html>\s*',
            r'<meta charset[^>]*>\s*', r'<meta name="viewport"[^>]*>\s*']:
    h = re.sub(pat, '', h, flags=re.I)
h = h.replace('<title>Kinetics Türkiye — Profesyonel Tırnak Bakımı</title>', '<title>Kinetics Türkiye Önizleme</title>')
h = h.replace('<script src=', '<script>document.documentElement.lang="tr"</script>\n<script src=', 1)
open(out + '/index.html', 'w', encoding='utf-8').write(h)
files = []
for root, _, fs in os.walk(src):
    for f in fs:
        p = os.path.relpath(os.path.join(root, f), src)
        if p in ('index.html', 'README.md', 'vercel.json') or p.startswith('scripts'): continue
        files.append(p)
files.sort()
json.dump(files, open(out + '/../onizleme_files.json', 'w'))
print(len(files)); print(h[:300])
