"""Check both Apple-issued provisioning profiles before allowing a manual archive."""
import base64
import datetime
import json
import os
import pathlib
import plistlib
import sys
import uuid


def prepare(folder, env):
    identifiers = {"ios": "id.tempo.halfmarathon", "watch": "id.tempo.halfmarathon.watchkitapp"}
    profiles = {}
    team = None
    for kind, identifier in identifiers.items():
        info = plistlib.loads((folder / (kind + ".plist")).read_bytes())
        owner = info["TeamIdentifier"][0]
        entitlements = info["Entitlements"]
        if team and owner != team:
            raise ValueError("Profil harus dari satu tim Apple Developer")
        team = owner
        if entitlements["application-identifier"] != info["ApplicationIdentifierPrefix"][0] + "." + identifier:
            raise ValueError("Bundle ID tidak cocok untuk " + kind)
        if info["ExpirationDate"] <= datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None):
            raise ValueError("Profil kedaluwarsa untuk " + kind)
        if info.get("ProvisionedDevices") or info.get("ProvisionsAllDevices") or entitlements.get("get-task-allow"):
            raise ValueError("Gunakan profil App Store Connect untuk " + kind)
        if kind == "watch" and not entitlements.get("com.apple.developer.healthkit"):
            raise ValueError("Aktifkan HealthKit di profil jam")
        profile = str(uuid.UUID(info["UUID"])).upper()
        profiles[identifier] = profile
        (folder / (kind + ".uuid")).write_text(profile)
    (folder / "team").write_text(team)
    api_key = base64.b64decode(env["ASC_KEY_P8_BASE64"]).decode()
    if not api_key.startswith("-----BEGIN PRIVATE KEY-----"):
        raise ValueError("Berkas API App Store Connect tidak sesuai")
    (folder / "api.json").write_text(json.dumps(dict(
        key_id=env["ASC_KEY_ID"], issuer_id=env["ASC_ISSUER_ID"], key=api_key, in_house=False
    )))
    (folder / "ExportOptions.plist").write_bytes(plistlib.dumps(dict(
        method="app-store-connect", signingStyle="manual", teamID=team, provisioningProfiles=profiles,
        signingCertificate="Apple Distribution", manageAppVersionAndBuildNumber=False, uploadSymbols=True
    )))


if __name__ == "__main__":
    prepare(pathlib.Path(sys.argv[1]), os.environ)
