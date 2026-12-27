# -*- mode: python ; coding: utf-8 -*-
from pathlib import Path
from PyInstaller.utils.hooks import collect_all, collect_submodules

PROJECT_ROOT = Path(SPECPATH).resolve().parent
REPORT_ASSETS = PROJECT_ROOT / 'frontend' / 'src' / 'assets'

hiddenimports = ['unicodedata', 'passlib.handlers.pbkdf2', 'passlib.handlers.sha2_crypt']
hiddenimports += collect_submodules('passlib.handlers')
datas = [
    ('app', 'app'),
    (str(REPORT_ASSETS / 'body.jpg'), 'report_assets'),
    (str(REPORT_ASSETS / 'dait-logo.png'), 'report_assets'),
]
binaries = []
for package in ('onnxruntime', 'numpy', 'imageio_ffmpeg', 'cryptography'):
    package_datas, package_binaries, package_hiddenimports = collect_all(package)
    datas += package_datas
    binaries += package_binaries
    hiddenimports += package_hiddenimports


a = Analysis(
    ['run_desktop.py'],
    pathex=[],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    [],
    name='DAIT-Backend',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=True,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name='DAIT-Backend',
)
