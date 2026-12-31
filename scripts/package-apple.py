"""Build the GitHub downloads from a tested commit and its simulator artifact."""
import argparse
import hashlib
import pathlib
import plistlib
import stat
import subprocess
import zipfile


def git(*args):
    return subprocess.check_output(["git", *args])


def validate(archive, executable):
    with zipfile.ZipFile(archive) as bundle:
        if bundle.testzip() is not None:
            raise ValueError("Arsip rusak")
        if executable and not bundle.getinfo(executable).external_attr >> 16 & stat.S_IXUSR:
            raise ValueError(f"Berkas tidak dapat dijalankan: {executable}")
        for path in bundle.namelist():
            if path.startswith("/") or ".." in pathlib.PurePosixPath(path).parts:
                raise ValueError("Jalur arsip tidak aman")
            if path.lower().endswith((".p12", ".private", ".mobileprovision", ".p8", ".key", ".pem")):
                raise ValueError("Materi privat tidak boleh didistribusikan")


def create(simulator, output, commit):
    if git("diff", "--name-only", commit, "HEAD", "--", "watchOS", ".github/workflows/iphone.yml"):
        raise ValueError("Kode berubah sejak build simulator")
    output.mkdir(parents=True, exist_ok=True)
    source = output / "Tempo-Xcode.zip"
    packaged = output / "Tempo-Simulator.zip"
    if simulator.resolve() == packaged.resolve():
        raise ValueError("Pilih folder keluaran yang berbeda dari berkas asli")
    validate(simulator, "Tempo.app/Tempo")
    validate(simulator, "Tempo.app/Watch/TempoWatch.app/TempoWatch")
    with zipfile.ZipFile(simulator) as original:
        phone = plistlib.loads(original.read("Tempo.app/Info.plist"))
        watch = plistlib.loads(original.read("Tempo.app/Watch/TempoWatch.app/Info.plist"))
        if (phone["DTPlatformName"] != "iphonesimulator" or watch["DTPlatformName"] != "watchsimulator"
                or watch["WKCompanionAppBundleIdentifier"] != phone["CFBundleIdentifier"]
                or phone["CFBundleIdentifier"] != "id.tempo.halfmarathon"
                or watch["CFBundleIdentifier"] != "id.tempo.halfmarathon.watchkitapp"
                or any(phone[key] != watch[key] for key in ["CFBundleVersion","CFBundleShortVersionString"])):
            raise ValueError("Identitas target Apple tidak cocok")
    version = phone["CFBundleShortVersionString"]
    revision = git("rev-parse",commit).decode().strip()
    instructions = git("show","HEAD:docs/apple/README.md")
    packaged.write_bytes(simulator.read_bytes())
    with zipfile.ZipFile(packaged,"a",zipfile.ZIP_DEFLATED) as bundle:
        installer = zipfile.ZipInfo("pasang-simulator.sh")
        installer.external_attr = 0o100755 << 16
        bundle.writestr(installer, git("show","HEAD:docs/apple/pasang-simulator.sh"))
    with zipfile.ZipFile(source,"w",zipfile.ZIP_DEFLATED) as bundle:
        for filename in git("ls-tree","-r","--name-only",revision,"--","watchOS").decode().splitlines():
            bundle.writestr(filename.removeprefix("watchOS/"),git("show",revision+":"+filename))
    for filename in [source, packaged]:
        with zipfile.ZipFile(filename,"a",zipfile.ZIP_DEFLATED) as bundle:
            bundle.writestr("MULAI-DI-SINI.md", instructions)
            bundle.writestr("BUILD.txt", f"Tempo {version}\n{revision}\n")
            for page in ("privasi.md","bantuan.md","uji-perangkat.md"):
                bundle.writestr(page,git("show","HEAD:docs/apple/"+page))
    validate(packaged,"pasang-simulator.sh")
    validate(source,None)
    with zipfile.ZipFile(simulator) as original, zipfile.ZipFile(packaged) as final:
        for entry in original.infolist():
            if original.read(entry) != final.read(entry.filename):
                raise ValueError("Isi aplikasi berubah")
    with zipfile.ZipFile(source) as bundle:
        for path in ("TempoWatch.xcodeproj/project.pbxproj","App/Workout.swift","Phone/PhoneApp.swift","Shared/Connection.swift"):
            if not bundle.read(path):
                raise ValueError("Proyek Xcode tidak lengkap")
    sums = "".join(f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.name}\n" for path in (source, packaged))
    (output / "SHA256SUMS.txt").write_text(sums)
    print(f"Tempo {version} · {revision}\n{sums}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("simulator", type=pathlib.Path)
    parser.add_argument("output", type=pathlib.Path)
    parser.add_argument("--commit", required=True, help="SHA of the macOS CI build")
    args = parser.parse_args()
    create(args.simulator,args.output,args.commit)
