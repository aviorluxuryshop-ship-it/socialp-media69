"""Socialp ofisine teslimat ekler: dosyayı yükler (4 MB parçalar) ve işe bağlar.

Kullanım:
  python office_upload.py --job msg_xxx --agent editor --title "Restoran reels" video.mp4 [başka dosyalar...]
  python office_upload.py --job msg_xxx --agent webgelistirici --site https://ornek.vercel.app --title "Yeni site"

Tür dosya uzantısından anlaşılır (mp4/mov/webm: video, jpg/png/webp/gif: image, diğerleri: file).
Sadece Python standart kütüphanesi kullanır. Ofiste şifre yok, başlık gerekmez.
"""
import argparse
import json
import mimetypes
import os
import sys
import urllib.request

OFFICE = os.environ.get("OFFICE_URL", "https://socialp-office.vercel.app")
VIDEO = {".mp4", ".mov", ".webm", ".m4v"}
IMAGE = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


def call(method, path, body=None, raw=None):
    data = raw if raw is not None else (json.dumps(body).encode("utf-8") if body is not None else None)
    headers = {"Content-Type": "application/octet-stream" if raw is not None else "application/json"}
    req = urllib.request.Request(OFFICE + path, data=data, method=method, headers=headers)
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode("utf-8") or "{}")


def upload(path):
    size = os.path.getsize(path)
    name = os.path.basename(path)
    ctype = mimetypes.guess_type(name)[0] or "application/octet-stream"
    start = call("POST", "/api/upload", {"name": name, "type": ctype, "size": size})
    with open(path, "rb") as f:
        for n in range(start["parts"]):
            chunk = f.read(start["partSize"])
            call("PUT", f"/api/upload?id={start['id']}&part={n}", raw=chunk)
            print(f"  {name}: parça {n + 1}/{start['parts']}")
    ext = os.path.splitext(name)[1].lower()
    kind = "video" if ext in VIDEO else "image" if ext in IMAGE else "file"
    return {"type": kind, "file": start["id"], "title": name}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--job", required=True, help="İş kimliği (msg_...)")
    p.add_argument("--agent", default="asistan")
    p.add_argument("--title", default="")
    p.add_argument("--site", action="append", default=[], help="Site adresi (birden çok olabilir)")
    p.add_argument("files", nargs="*")
    a = p.parse_args()
    items = []
    for path in a.files:
        item = upload(path)
        if a.title and len(a.files) == 1:
            item["title"] = a.title
        items.append(item)
    for url in a.site:
        items.append({"type": "site", "url": url, "title": a.title or url})
    if not items:
        sys.exit("Dosya ya da --site ver.")
    for it in items:
        it["agent"] = a.agent
    call("POST", "/api/write", {"op": "inbox.update", "data": {"id": a.job, "from": a.agent, "deliverables": items}})
    print(f"{len(items)} teslimat {a.job} işine eklendi.")


if __name__ == "__main__":
    main()
