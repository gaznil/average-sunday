"""Cuts Baloo Chettan 2 (OFL, no reserved name) down to what the loading and start screens write: python tools/menu-font.py"""
from fontTools import subset
MALAYALAM = 'ഒരു സാധാരണ ഞായറാഴ്ച'
options = subset.Options(flavor='woff2', layout_features=['*'])
font = subset.load_font('public/assets/fonts/BalooChettan2.ttf', options)
cut = subset.Subsetter(options)
cut.populate(unicodes=[*range(0x20, 0x17f), 0x2019, 0x20b9, 0x200c, 0x200d], text=MALAYALAM)
cut.subset(font)
subset.save_font(font, 'public/assets/fonts/sunday-menu.woff2', options)
