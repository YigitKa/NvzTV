"""Kanal logoları dizini: açık tv-logo/tv-logos arşivindeki dosya adlarından tv/js/logos.js yazar (görselin kendisi pakete girmez, TV gerekince ister).
   curl -s "https://api.github.com/repos/tv-logo/tv-logos/git/trees/main?recursive=1" -o agac.json && python dev/logo-listesi.py agac.json"""
import json, re, sys, collections
LANDS = dict(TR='turkey', DE='germany', GB='united-kingdom', FR='france', BG='bulgaria', RO='romania', NL='netherlands', GR='greece', US='united-states', PL='poland', PT='portugal', AL='albania', ES='spain', RU='russia', AT='austria', IT='italy', SA='world-middle-east', AE='united-arab-emirates', IL='israel', DK='nordic/denmark', HU='hungary', BE='belgium', CZ='czech-republic', CH='switzerland', RS='serbia', HR='croatia', UA='ukraine', IN='india', CA='canada', BR='brazil', AR='argentina', ZA='south-africa', AZ='azerbaijan', NO='nordic/norway', SE='nordic/sweden', FI='nordic/finland', XX='international')
tree, out = [x['path'] for x in json.load(open(sys.argv[1], encoding='utf-8'))['tree'] if x['path'].endswith('.png')], collections.OrderedDict()
for code, folder in LANDS.items():
    pre = 'countries/' + folder + '/'; names = [p[len(pre):-4] for p in tree if p.startswith(pre) and '/' not in p[len(pre):] and re.match(r'^[a-z0-9-]+$', p[len(pre):-4]) and '-hz-' not in p]
    if code == 'XX': names += [p[len(pre):-4] for p in tree if re.match(pre + r'beinsports/old/stacked/bein-sports-(max-)?\d+(-max)?-int\.png$', p)]
    tail = collections.Counter(n.rsplit('-', 1)[-1] for n in names).most_common(1)[0][0]
    out[code] = [folder, tail, ' '.join(n[:-len(tail) - 1] if n.endswith('-' + tail) else n + '!' for n in sorted(names))]
print({k: (v[1], len(v[2].split())) for k, v in out.items()})
open('tv/js/logos.js', 'w', encoding='utf-8', newline='\n').write("'use strict';\n/* dev/logo-listesi.py yazar. Ülke: [klasör, son ek, dosya adları]. Kaynak: github.com/tv-logo/tv-logos */\nS.LOGOS = " + json.dumps(out, separators=(',', ':')) + ';\n')
