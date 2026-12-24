#!/usr/bin/env bash
set -euo pipefail
tag=${CI_COMMIT_TAG:?}
[[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
tools="$ANDROID_HOME/build-tools/35.0.0"
apk="Tempo-Android-$tag.apk"
project="$CI_API_V4_URL/projects/$CI_PROJECT_ID"
registry="$project/packages/generic"
auth="JOB-TOKEN: ${CI_JOB_TOKEN:?}"
# Signing happens outside GitLab. Never inject the production keystore into a job.
curl -fsSL -H "$auth" "$registry/tempo-signed/$CI_COMMIT_SHA/$apk" -o "$apk"
"$tools/apksigner" verify --print-certs "$apk" > signer.txt
grep -Fx 'Signer #1 certificate SHA-256 digest: f055c6b6b597971bbc65f3c9c1fd552bc0a31dcf83974d89dabbf9b517090793' signer.txt
"$tools/zipalign" -c -P 16 4 "$apk"
"$tools/aapt" dump badging "$apk" > package.txt
grep -F "package: name='id.tempo.halfmarathon.run'" package.txt | grep -F "versionName='${tag#v}'"
python3 scripts/verify-android-payload.py unsigned.apk "$apk"
sha256sum "$apk"
url="$registry/tempo-android/$tag/$apk"
curl -fsS -H "$auth" --upload-file "$apk" "$url"
curl -fsSL -H "$auth" "$url" -o verify.apk
cmp verify.apk "$apk"
python3 - "$tag" "$apk" "$url" <<'PY'
from pathlib import Path
import json,sys,hashlib
tag,apk,url=sys.argv[1:]
notes=Path('docs/releases/'+tag+'.md').read_text()
notes+='\n\nSHA-256 `'+hashlib.sha256(Path(apk).read_bytes()).hexdigest()+'`'
Path('release.json').write_text(json.dumps(dict(name='Tempo Run '+tag,tag_name=tag,description=notes,
    assets=dict(links=[dict(name=apk,url=url,direct_asset_path='/'+apk,link_type='package')]))))
PY
curl -fsS -H "$auth" -H 'Content-Type: application/json' --data-binary @release.json "$project/releases" -o published.json
