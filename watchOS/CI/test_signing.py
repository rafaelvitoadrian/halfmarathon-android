import base64
import datetime
import pathlib
import plistlib
import tempfile
import unittest
import uuid
from signing import prepare


class SigningCheck(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.folder = pathlib.Path(self.tmp.name)
        self.env = dict(ASC_KEY_P8_BASE64=base64.b64encode(b"-----BEGIN PRIVATE KEY-----").decode(),
                        ASC_ISSUER_ID="test", ASC_KEY_ID="test")
        self.info = dict(TeamIdentifier=["TEAM"], ApplicationIdentifierPrefix=["PREFIX"],
                         ExpirationDate=datetime.datetime(2099,1,1), UUID=str(uuid.uuid4()),
                         Entitlements={"application-identifier":"PREFIX.id.tempo.halfmarathon"})
        self.write("ios")
        self.info["UUID"] = str(uuid.uuid4())
        self.info["Entitlements"]["application-identifier"] += ".watchkitapp"
        self.info["Entitlements"]["com.apple.developer.healthkit"] = True
        self.write("watch")

    def write(self, kind):
        (self.folder / (kind+".plist")).write_bytes(plistlib.dumps(self.info))

    def test_export(self):
        prepare(self.folder,self.env)
        export = plistlib.loads((self.folder / "ExportOptions.plist").read_bytes())
        self.assertEqual(len(export["provisioningProfiles"]),2)
        self.assertEqual(export["teamID"],"TEAM")

    def test_invalid_profiles(self):
        for field, invalid in [("TeamIdentifier",["OTHER"]),("ExpirationDate",datetime.datetime(2000,1,1)),
                               ("ProvisionedDevices",["test"]),("ProvisionsAllDevices",True)]:
            with self.subTest(field=field):
                old = self.info.get(field)
                self.info[field] = invalid
                self.write("watch")
                with self.assertRaises(ValueError): prepare(self.folder,self.env)
                if old is None: del self.info[field]
                else: self.info[field] = old

    def test_wrong_id_or_missing_capability(self):
        del self.info["Entitlements"]["com.apple.developer.healthkit"]
        self.write("watch")
        with self.assertRaisesRegex(ValueError,"HealthKit"): prepare(self.folder,self.env)
        self.info["Entitlements"]["application-identifier"] = "other"
        self.write("watch")
        with self.assertRaisesRegex(ValueError,"Bundle ID"): prepare(self.folder,self.env)


if __name__ == "__main__":
    unittest.main()
