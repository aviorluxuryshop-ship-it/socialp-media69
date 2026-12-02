"""Claude önizleme (Artifact) için panelin iskeletsiz index.html kopyasını üretir.
Kullanım: python3 panel/scripts/onizleme_build.py <çıktı klasörü>
Çıktıya index.html yazılır; stdout'a yayınlanacak dosya haritası (yayın yolu -> kök'e göre kaynak) basılır.
Önizlemede panel ve site aynı adreste olmadığı için ürün/sipariş entegrasyonu görünmez; canlıda çalışır."""
import os, re, sys, json
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.abspath(os.path.join(here, '..', '..'))      # kinetics/
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/panel-onizleme'
os.makedirs(out, exist_ok=True)
h = open(os.path.join(root, 'panel', 'index.html'), encoding='utf-8').read()
for pat in [r'<!doctype html>\s*', r'<html[^>]*>\s*', r'<head>\s*', r'</head>\s*', r'<body>\s*', r'</body>\s*', r'</html>\s*', r'<meta charset[^>]*>\s*', r'<meta name="viewport"[^>]*>\s*']:
    h = re.sub(pat, '', h, flags=re.I)
h = h.replace('../img/', 'img/')
h = h.replace('<script src="panel.js"', '<script>document.documentElement.lang="tr"</script>\n<script src="panel.js"', 1)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(h)
files = {'panel.css': 'panel/panel.css', 'panel.js': 'panel/panel.js', 'data.json': 'data.json', 'img/m/logo.png': 'img/m/logo.png', 'img/m/favicon.png': 'img/m/favicon.png'}
data = json.load(open(os.path.join(root, 'data.json'), encoding='utf-8'))
for p in data['products']:
    f = 'img/' + p['img'][0]
    files[f] = f
print(json.dumps(files))
