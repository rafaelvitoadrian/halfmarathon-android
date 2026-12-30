import re
import sys
from hashlib import sha256
from zipfile import ZipFile


def payload(path):
    entries = {}
    signing = re.compile(r"META-INF/(MANIFEST\.MF|[^/]+\.(SF|RSA|DSA|EC))", re.I)
    with ZipFile(path) as apk:
        for entry in apk.infolist():
            name = entry.filename
            if entry.is_dir() or signing.fullmatch(name):
                continue
            if name in entries:
                raise ValueError(f"Duplicate entry: {name}")
            entries[name] = sha256(apk.read(entry)).digest()
    return entries


unsigned, signed = map(payload, sys.argv[1:3])
difference = [name for name in unsigned.keys() | signed.keys() if unsigned.get(name) != signed.get(name)]
if difference:
    sys.exit("APK differs from the CI build: " + ", ".join(sorted(difference)))
required = {"AndroidManifest.xml", "classes.dex"}
if sys.argv[3:] != ["--watch"]:
    required.add("assets/public/index.html")
if required - signed.keys():
    sys.exit("Required Android payload is missing")
print(f"Verified {len(signed)} entries against the CI APK.")
