"""Administrator build step; physicians never install Python or run commands."""
import hashlib
import io
import json
import os
import platform
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

VERSION = '0.9.3'
ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / '.runtime' / 'hub-biomcp'

def get(url, maximum):
    assert url.startswith(('https://pypi.org/', 'https://files.pythonhosted.org/'))
    with urllib.request.urlopen(url, timeout=30) as response:
        assert response.url.startswith(('https://pypi.org/', 'https://files.pythonhosted.org/'))
        data = response.read(maximum + 1)
    if len(data) > maximum:
        raise RuntimeError('Download exceeds limit')
    return data

def main():
    machine = platform.machine().lower()
    if sys.platform == 'darwin':
        suffix = 'macosx_11_0_arm64.whl' if machine in ('arm64', 'aarch64') else 'macosx_10_12_x86_64.whl'
    elif sys.platform == 'linux':
        suffix = 'manylinux_2_28_aarch64.whl' if machine in ('arm64', 'aarch64') else 'manylinux_2_28_x86_64.whl'
    else:
        raise RuntimeError('This setup step currently supports macOS and Linux only')
    release = json.loads(get('https://pypi.org/pypi/biomcp-cli/' + VERSION + '/json', 1024 * 1024))
    wheels = [row for row in release['urls'] if row['filename'].endswith(suffix)]
    if len(wheels) != 1:
        raise RuntimeError('No unambiguous supported binary')
    wheel = wheels[0]
    archive = get(wheel['url'], 32 * 1024 * 1024)
    if hashlib.sha256(archive).hexdigest() != wheel['digests']['sha256']:
        raise RuntimeError('Package checksum mismatch')
    with zipfile.ZipFile(io.BytesIO(archive)) as package:
        matches = [name for name in package.namelist() if name.endswith('.data/scripts/biomcp')]
        if len(matches) != 1:
            raise RuntimeError('Unexpected wheel layout')
        if package.getinfo(matches[0]).file_size > 96 * 1024 * 1024:
            raise RuntimeError('Binary exceeds limit')
        binary = package.read(matches[0])
        licenses = [name for name in package.namelist() if '/licenses/' in name and name.endswith('LICENSE')]
        license_text = package.read(licenses[0]).decode() if len(licenses) == 1 else 'MIT — https://github.com/genomoncology/biomcp/blob/main/LICENSE\n'
    DEST.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=DEST, delete=False) as handle:
        staged = Path(handle.name)
        handle.write(binary)
    try:
        staged.chmod(0o755)
        version = subprocess.run([str(staged), '--version'], check=True, capture_output=True, timeout=15).stdout.decode().strip()
        if VERSION not in version:
            raise RuntimeError('Version mismatch')
        os.replace(staged, DEST / 'biomcp')
        (DEST / 'LICENSE').write_text(license_text)
        receipt = {'package': 'biomcp-cli', 'version': VERSION, 'wheel': wheel['filename'], 'wheelSha256': wheel['digests']['sha256'], 'binarySha256': hashlib.sha256(binary).hexdigest()}
        temp = DEST / 'receipt.json.tmp'
        temp.write_text(json.dumps(receipt, indent=2) + '\n')
        os.replace(temp, DEST / 'receipt.json')
        print(json.dumps({'ready': True, 'version': VERSION, 'platform': sys.platform, 'arch': machine}))
    finally:
        staged.unlink(missing_ok=True)

if __name__ == '__main__':
    main()
