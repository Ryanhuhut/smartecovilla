"""Ghép src/ thành index.html. Chạy: python3 build.py"""
import base64, pathlib
R = pathlib.Path(__file__).parent; S = R / 'src'
t = (S / 'page.html').read_text(encoding='utf-8')
for k, f in (('tracker', 'tracker.js'), ('tvcode', 'tv.js'), ('villa', 'villa.js')):
    t = t.replace(f'@@{k}@@', (S / f).read_text(encoding='utf-8'))
for n in ('tv', 'shutter', 'door'):
    t = t.replace(f'@@{n}@@', 'data:image/jpeg;base64,' + base64.b64encode((S / 'tex' / f'{n}.jpg').read_bytes()).decode())
(R / 'index.html').write_text(t, encoding='utf-8'); print('index.html', len(t))
