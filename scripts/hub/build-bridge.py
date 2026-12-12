"""Build the self-contained Mac preview app. No runtime Node/Python dependency."""
import hashlib
import json
import plistlib
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BUILD = ROOT / '.runtime' / 'bridge-build'
PUBLIC = ROOT / 'public' / 'downloads'
APP = BUILD / 'Opus Hub Bridge.app'

def run(*args):
    subprocess.run(args, cwd=ROOT, check=True)

if sys.platform != 'darwin':
    raise SystemExit('Build this Mac component on macOS with Apple command line tools.')
BUILD.mkdir(parents=True, exist_ok=True)
PUBLIC.mkdir(parents=True, exist_ok=True)
(APP / 'Contents' / 'MacOS').mkdir(parents=True, exist_ok=True)
(APP / 'Contents' / 'Resources').mkdir(parents=True, exist_ok=True)
sources = ['native/hub-bridge/BridgeCore.swift','native/hub-bridge/main.swift']
for arch in ['arm64','x86_64']:
    run('swiftc','-swift-version','5','-O','-target',arch+'-apple-macosx13.0','-module-cache-path',str(BUILD/'modules'),'-o',str(BUILD/('bridge-'+arch)),*sources)
binary = APP / 'Contents' / 'MacOS' / 'OpusHubBridge'
run('lipo','-create',str(BUILD/'bridge-arm64'),str(BUILD/'bridge-x86_64'),'-output',str(binary))
with (APP/'Contents'/'Info.plist').open('wb') as handle:
    plistlib.dump({'CFBundleExecutable':'OpusHubBridge','CFBundleIdentifier':'org.doctoropus.hub.bridge.preview','CFBundleName':'Opus Hub Bridge','CFBundleDisplayName':'Opus Hub Bridge','CFBundleVersion':'1','CFBundleShortVersionString':'0.1.0','CFBundlePackageType':'APPL','LSMinimumSystemVersion':'13.0','NSHighResolutionCapable':True},handle)
(APP/'Contents'/'Resources'/'README.txt').write_text('Opus Hub Bridge 0.1.0 — Mac preview build.\nTransfers only files explicitly selected by the user. No medical-device operation.\nPublic distribution requires Developer ID signing and Apple notarization.\n')
run('codesign','--force','--sign','-',str(APP))
run('codesign','--verify','--strict',str(APP))
run(str(binary),'--self-test')
archive = PUBLIC / 'opus-hub-bridge-macos.zip'
archive.unlink(missing_ok=True)
run('ditto','-c','-k','--sequesterRsrc','--keepParent',str(APP),str(archive))
metadata = {'version':'0.1.0','platform':'macOS 13+','architectures':['arm64','x86_64'],'signature':'ad-hoc-preview','notarized':False,'sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'bytes':archive.stat().st_size}
(PUBLIC/'opus-hub-bridge-macos.json').write_text(json.dumps(metadata,indent=2)+'\n')
print(json.dumps(metadata))
