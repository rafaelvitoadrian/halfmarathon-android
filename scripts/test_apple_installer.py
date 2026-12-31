"""Exercise the Mac install script with isolated stand-ins for CLI commands."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


PHONE = '01C7BEA3-EBBA-4DBD-8E65-3E3B52FE9192'
WATCH = 'BF28CCAC-1414-49A9-8EA0-C92742C817D4'
PAIR = f"""AE7F7199-B285-44D3-96AE-A170E86E495D (active, connected)
    Watch: Tempo watchOS ({WATCH}) (Booted)
    Phone: Tempo iOS ({PHONE}) (Booted)
"""


class SimulatorInstaller(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(prefix='Tempo uji ')
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.app = self.root / 'Tempo.app'
        self.watch = self.app / 'Watch' / 'TempoWatch.app'
        self.watch.mkdir(parents=True)
        (self.app / 'Tempo').touch()
        (self.watch / 'TempoWatch').touch()
        self.script = self.root / 'pasang-simulator.sh'
        shutil.copyfile(Path(__file__).resolve().parents[1] / 'docs/apple' / self.script.name, self.script)
        self.stub('codesign', 'exit "${SIGN_STATUS:-0}"')
        self.stub('plutil', '''
case "$*" in
  *TempoWatch.app*) echo "${WATCH_ID:-id.tempo.halfmarathon.watchkitapp}" ;;
  *) echo id.tempo.halfmarathon ;;
esac''')
        self.stub('xcrun', '''
if [ "$*" = "simctl list pairs" ]; then
  printf "%s" "$PAIRS"
else
  printf "%s|%s|%s|%s|%s\\n" "$#" "$1" "$2" "$3" "$4" >> calls
fi''')

    def stub(self, name, contents):
        tool = self.root / name
        tool.write_text('#!/bin/sh\n' + contents + '\n')
        tool.chmod(0o755)

    def execute(self, pairs=PAIR, **env):
        result = subprocess.run(
            ['bash', str(self.script)], capture_output=True, text=True,
            env={'PATH': str(self.root) + os.pathsep + os.environ['PATH'], 'PAIRS': pairs, **env})
        log = self.root / 'calls'
        return result.returncode, log.read_text().splitlines() if log.exists() else []

    def test_launch_order_and_paths_with_spaces(self):
        self.assertEqual(self.execute(), (0, [
            f'4|simctl|install|{PHONE}|{self.app}',
            f'4|simctl|install|{WATCH}|{self.watch}',
            f'4|simctl|install|{PHONE}|{self.app}',
            f'4|simctl|launch|{PHONE}|id.tempo.halfmarathon',
            f'4|simctl|launch|{WATCH}|id.tempo.halfmarathon.watchkitapp',
        ]))

    def test_incomplete_or_ambiguous_pairs_are_never_modified(self):
        for listing in ['', PAIR * 2, PAIR.replace('Booted', 'Shutdown', 1),
                        PAIR.replace('connected', 'disconnected'), PAIR.replace('active', 'inactive')]:
            with self.subTest(listing=listing):
                code, calls = self.execute(listing)
                self.assertNotEqual(code, 0)
                self.assertFalse(calls)

    def test_ignore_inactive_devices(self):
        self.assertEqual(self.execute(PAIR.replace('active', 'inactive') + PAIR)[0], 0)

    def test_abort_before_install_if_signature_or_identifier_is_wrong(self):
        for env in [dict(SIGN_STATUS='1'), dict(WATCH_ID='invalid')]:
            with self.subTest(env=env):
                code, calls = self.execute(**env)
                self.assertNotEqual(code, 0)
                self.assertFalse(calls)

    def test_partial_unzip(self):
        (self.watch / 'TempoWatch').unlink()
        self.assertEqual(self.execute(), (1, []))


if __name__ == '__main__':
    unittest.main()
