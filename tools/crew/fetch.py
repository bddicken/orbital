"""Fetch the CC0 source meshes used to build the cabin flight suits.
Only the selected render assets are included in the web build.
"""
import hashlib
import shutil
import urllib.request
from pathlib import Path
from zipfile import ZipFile

ROOT = Path('.work/raw/crew')
DATA = ROOT / 'data'
REV = 'a8bc2d54ff0ac92e78ff71431b1023eda42bf482'
PACKS = {
    'makehuman': '1604d6b35925c8b1c0a7a5e8be8d1f01a53ca8dd80e07dea95c1ba84b192e9b5',
    'makehuman_system_assets': 'b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107',
    'shirts01': 'a5a723b0e84a109bb190fcfeac7f1de4138d875da3e30fe5b3340eac9f38bcd3',
    'pants01': 'e4e0ec60db34f279be291a83cfd7b342a7c5cf09bb7676682a5f39f4f6ac4ad9',
}


def download(pack):
    path = ROOT / (pack + '.zip')
    if not path.exists():
        if pack == 'makehuman':
            url = 'https://codeload.github.com/makehumancommunity/makehuman/zip/' + REV
        else:
            url = f'https://files.makehumancommunity.org/asset_packs/{pack}/{pack}_cc0.zip'
        print('Fetching', pack, flush=True)
        tmp = path.with_suffix('.part')
        with urllib.request.urlopen(url, timeout=90) as src, tmp.open('wb') as out:
            shutil.copyfileobj(src, out)
        tmp.replace(path)
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024*1024), b''):
            digest.update(chunk)
    if digest.hexdigest() != PACKS[pack]:
        raise ValueError('Unexpected revision of ' + pack)
    return path


def extract(pack):
    file = download(pack)
    with ZipFile(file) as archive:
        for item in archive.infolist():
            name = item.filename
            if item.is_dir() or '..' in Path(name).parts or name.startswith('/'):
                continue
            if pack == 'makehuman':
                prefix = f'makehuman-{REV}/makehuman/data/'
                if not name.startswith(prefix):
                    continue
                name = name[len(prefix):]
                if not name.startswith(('3dobjs/base.obj', 'rigs/default', 'targets/')):
                    continue
                if name.startswith('targets/') and not name.endswith('.target'):
                    continue
                if any(age in name for age in ('baby', 'child')):
                    continue
            elif pack == 'makehuman_system_assets':
                if not name.startswith(('hair/', 'eyes/', 'eyebrows/', 'eyelashes/', 'skins/',
                                           'teeth/teeth_base/', 'tongue/tongue01/')):
                    continue
                if name.startswith('skins/') and ('suit' in name or 'old_' in name):
                    continue
            elif not name.startswith(('clothes/namuhekam_male_polo_shirt/', 'clothes/cortu_cargo_pants/',
                                      'clothes/toigo_basic_tucked_t-shirt/')):
                continue
            if not name.endswith(('.mhclo','.mhmat','.mhw','.mhskel','.obj','.target','.png')):
                continue
            dest = DATA / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(item) as stream, dest.open('wb') as out:
                shutil.copyfileobj(stream, out)


if __name__ == '__main__':
    ROOT.mkdir(parents=True, exist_ok=True)
    for pack in PACKS:
        extract(pack)
