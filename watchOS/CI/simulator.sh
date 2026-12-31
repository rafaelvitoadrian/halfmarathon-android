#!/bin/bash
set -euo pipefail
export PATH="/usr/bin:/bin:/usr/sbin:/sbin:$PATH"
sim() {
  echo "[$(date -u +%T)] simctl $1" >&2
  python3 -c 'import subprocess,sys
args=sys.argv[1:]
sys.exit(subprocess.run(["xcrun","simctl"]+args,timeout=420 if args[0]=="bootstatus" else 180).returncode)' "$@"
}
pick() {
  sim list devices available -j | python3 -c '
import json,sys,subprocess
kind,preferred=sys.argv[1:]
runtimes=json.load(sys.stdin)["devices"]
for runtime,devices in sorted(runtimes.items(),key=lambda item: (item[0].endswith("-26-5"),item[0]),reverse=True):
    if "."+kind+"-" not in runtime or not devices: continue
    pool=[d for d in devices if ("iPhone" if kind=="iOS" else "Apple Watch") in d["name"]]
    if not pool: continue
    item=next((d for d in pool if preferred in d["name"]),pool[0])
    print(runtime, item["name"],file=sys.stderr)
    # Hosted images can already have the default devices paired. Use isolated test devices.
    print(subprocess.check_output(["xcrun","simctl","create","Tempo "+kind,item["deviceTypeIdentifier"],runtime],text=True,timeout=60).strip())
    break
else: sys.exit("No simulator runtime")' "$@"
}
app=id.tempo.halfmarathon
product="$RUNNER_TEMP/verified/Tempo.app"
mkdir -p "$RUNNER_TEMP/report"
if [[ "$1" == boot ]]; then
  phone=$(pick iOS "iPhone 17e")
  watch=$(pick watchOS "40mm")
  sim pair "$watch" "$phone"
  sim list pairs
  echo "phone=$phone" >> "$GITHUB_ENV"
  echo "watch=$watch" >> "$GITHUB_ENV"
  sim bootstatus "$phone" -b > "$RUNNER_TEMP/report/ios-boot.log" || { tail -8 "$RUNNER_TEMP/report/ios-boot.log"; exit 1; }
  sim bootstatus "$watch" -b > "$RUNNER_TEMP/report/watch-boot.log" || { tail -8 "$RUNNER_TEMP/report/watch-boot.log"; exit 1; }
  open "$(xcode-select -p)/Applications/Simulator.app" --args -CurrentDeviceUDID "$phone"
  sleep 3
  sim list pairs
  exit 0
fi
if [[ "$1" == install ]]; then
sim install "$phone" "$product"
sim install "$watch" "$product/Watch/TempoWatch.app"
# Refresh the iOS app registration once the Watch app is present.
sim install "$phone" "$product"
sim get_app_container "$phone" "$app" app
sim get_app_container "$watch" "$app.watchkitapp" app
exit 0
fi
if [[ "$1" == exchange ]]; then
launch_pair() {
  sim list pairs
  sim launch --terminate-running-process "$phone" "$app" --pair-qa || return 1
  sim launch --terminate-running-process "$watch" "$app.watchkitapp" --pair-qa || return 1
}
if ! launch_pair; then
  sleep 12
  launch_pair
fi
ios=$(sim get_app_container "$phone" "$app" data)
wos=$(sim get_app_container "$watch" "$app.watchkitapp" data)
check_pair() {
python3 - "$ios" "$wos" <<'PY'
import sys,time,json,pathlib
def journal(root):
    try: return json.loads((pathlib.Path(root)/"Library/Application Support/tempo.json").read_text())
    except FileNotFoundError: return {}
for attempt in range(100):
    phone,watch=map(journal,sys.argv[1:])
    if phone.get("runs") and watch.get("plan",{}).get("targetPace")==575:
        assert phone["runs"]==watch["runs"] and len(phone["runs"])==1
        assert phone["runs"][0]["metres"]==4321 and phone["plan"]==watch["plan"]
        pathlib.Path("pair.ok").touch()
        print("PAIR_OK: watch workout received and phone settings applied")
        break
    time.sleep(1)
else:
    for path in sys.argv[1:]:
        status = pathlib.Path(path)/"Library/Application Support/connection.txt"
        print(status.read_text() if status.exists() else "WCSession not ready")
        print("WC events", sorted(event.stem for event in status.parent.glob("pair-*.txt")))
        for error in status.parent.glob("error-*.txt"):
            print(error.name,error.read_text())
    print("iPhone runs",len(phone.get("runs",[])), "Watch pace",watch.get("plan",{}).get("targetPace"))
    assert phone.get("plan",{}).get("targetPace")==575 and watch.get("runs",[{}])[0].get("metres")==4321
    if phone.get("runs"):
        assert phone["runs"]==watch["runs"] and len(phone["runs"])==1
        print("Hasil 4321 m diterima iPhone satu kali. Target jam belum sesuai.")
    else:
        print("Hasil lari belum diterima iPhone.")
PY
}
check_pair
if [[ ! -e pair.ok ]]; then
  sim io "$phone" screenshot "$RUNNER_TEMP/report/first-phone.png"
  sim io "$watch" screenshot "$RUNNER_TEMP/report/first-watch.png"
  sim shutdown "$watch"
  sim shutdown "$phone"
  sim bootstatus "$phone" -b > "$RUNNER_TEMP/report/phone-restart.log"
  sim bootstatus "$watch" -b > "$RUNNER_TEMP/report/watch-restart.log"
  sleep 15
  launch_pair || { sleep 12; launch_pair; }
  check_pair
fi
sim io "$watch" screenshot "$RUNNER_TEMP/report/watch.png"
sim io "$phone" screenshot "$RUNNER_TEMP/report/pair.png"
exit 0
fi
sim terminate "$phone" "$app" || true
ios=$(sim get_app_container "$phone" "$app" data)
sim launch "$phone" "$app" --preview-phone
for page in 0 1 2; do
    marker="$ios/Library/Application Support/page-$page"
    for attempt in {1..30}; do [[ ! -f "$marker" ]] || break; sleep 1; done
    test -f "$marker"
    sleep 2
    sim io "$phone" screenshot "$RUNNER_TEMP/report/phone-$page.png"
    rm "$marker"
done
test -f pair.ok || { echo "::error::Pertukaran dua arah belum terbukti"; exit 1; }
