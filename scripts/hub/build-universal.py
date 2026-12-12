"""One desktop codebase -> ready self-contained packages. Developer step only."""
import argparse
import hashlib
import json
import os
import plistlib
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BUILD = ROOT / '.runtime' / 'universal-build'
PUBLIC = ROOT / 'public' / 'downloads'
parser = argparse.ArgumentParser()
parser.add_argument('--dotnet', default=shutil.which('dotnet'))
args = parser.parse_args()
if not args.dotnet:
    raise SystemExit('Administrator: install the pinned .NET SDK or pass --dotnet /path/to/dotnet')
if subprocess.check_output([args.dotnet, '--version'], text=True).strip() != '10.0.404':
    raise SystemExit('This preview is built with .NET SDK 10.0.404; select that SDK explicitly.')
env = dict(os.environ, DOTNET_CLI_HOME=str(BUILD/'dotnet-home'), AVALONIA_TELEMETRY_OPTOUT='1', DOTNET_CLI_TELEMETRY_OPTOUT='1', DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1', DOTNET_GENERATE_ASPNET_CERTIFICATE='false')

def run(*command):
    subprocess.run(command, cwd=ROOT, env=env, check=True)

BUILD.mkdir(parents=True, exist_ok=True)
PUBLIC.mkdir(parents=True, exist_ok=True)
for rid in ['win-x64', 'osx-arm64', 'osx-x64']:
    run(args.dotnet, 'publish', 'native/hub-universal/Desktop/HubBridge.csproj', '-c', 'Release', '-r', rid, '--self-contained', 'true', '-p:PublishTrimmed=false', '-o', str(BUILD/rid))

readme = '''Opus Hub Bridge 0.2.0 — universal preview
Windows x64: unzip, open OpusHubBridge.exe. Windows 11 is the release test target.
Mac 15+: unzip, open Opus Hub Bridge.app. Apple Silicon and Intel included.
Open Devices in Hub, enter the eight-digit code, approve the displayed site.
You choose each export file yourself. No medical-device operation is performed.
Windows execution must be verified on Windows before public release.
Packages are preview builds; public distribution requires code signing/notarization.
If the operating system blocks opening, use ordinary file import without changing security settings.
'''
windows = PUBLIC/'opus-hub-bridge-windows-x64.zip'
with zipfile.ZipFile(windows, 'w', compression=zipfile.ZIP_DEFLATED) as package:
    for path in sorted((BUILD/'win-x64').rglob('*')):
        if path.is_file() and path.suffix!='.pdb':package.write(path,'Opus Hub Bridge/'+str(path.relative_to(BUILD/'win-x64')))
    package.writestr('Opus Hub Bridge/README.txt',readme)
    package.write(ROOT/'native/hub-universal/THIRD-PARTY-NOTICES.txt','Opus Hub Bridge/THIRD-PARTY-NOTICES.txt')

if sys.platform!='darwin':
    raise SystemExit('Windows package built. macOS universal packaging/signature verification needs the Mac build lane.')
app = BUILD/'Opus Hub Bridge.app'
if app.exists():shutil.rmtree(app)
macos = app/'Contents'/'MacOS';resources=app/'Contents'/'Resources'
macos.mkdir(parents=True);resources.mkdir(parents=True)
for rid in ['osx-arm64','osx-x64']:
    shutil.copytree(BUILD/rid,resources/rid,ignore=shutil.ignore_patterns('*.pdb'))
for arch in ['arm64','x86_64']:
    run('swiftc','-O','-target',arch+'-apple-macosx15.0','-module-cache-path',str(BUILD/'modules'),'-o',str(BUILD/('launch-'+arch)),'native/hub-universal/launcher.swift')
run('lipo','-create',str(BUILD/'launch-arm64'),str(BUILD/'launch-x86_64'),'-output',str(macos/'OpusHubBridge'))
with (app/'Contents'/'Info.plist').open('wb') as handle:
    plistlib.dump({'CFBundleExecutable':'OpusHubBridge','CFBundleIdentifier':'org.doctoropus.hub.bridge.universal','CFBundleName':'Opus Hub Bridge','CFBundleDisplayName':'Opus Hub Bridge','CFBundleVersion':'2','CFBundleShortVersionString':'0.2.0','CFBundlePackageType':'APPL','LSMinimumSystemVersion':'15.0','NSHighResolutionCapable':True},handle)
(resources/'README.txt').write_text(readme)
shutil.copyfile(ROOT/'native/hub-universal/THIRD-PARTY-NOTICES.txt',resources/'THIRD-PARTY-NOTICES.txt')
run('codesign','--force','--deep','--sign','-',str(app))
run('codesign','--verify','--deep','--strict',str(app))
mac = PUBLIC/'opus-hub-bridge-macos-universal.zip';mac.unlink(missing_ok=True)
run('ditto','-c','-k','--sequesterRsrc','--keepParent',str(app),str(mac))
downloads=[]
for operating_system,path in [('windows',windows),('macos',mac)]:
    downloads.append({'os':operating_system,'url':'/downloads/'+path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'bytes':path.stat().st_size,'preview':True})
manifest={'version':'0.2.0','protocolVersion':1,'downloads':downloads,'windowsExecutionVerified':False,'macExecutionVerified':False}
(PUBLIC/'opus-hub-bridge-universal.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps({'version':'0.2.0','packages':[{k:item[k] for k in ['os','bytes','sha256']} for item in downloads]}))
