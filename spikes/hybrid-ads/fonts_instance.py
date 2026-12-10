# Pin a variable TTF to static weights (Satori ignores variation axes).
# usage: python fonts_instance.py <in.ttf> <out-prefix> <wght>[,<wght>...] [opsz]
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

src, prefix, weights = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
opsz = float(sys.argv[4]) if len(sys.argv) > 4 else None
for w in weights:
    font = TTFont(src)
    axes = {a.axisTag for a in font['fvar'].axes}
    loc = {'wght': float(w)}
    if 'opsz' in axes:
        loc['opsz'] = opsz or 14.0
    if 'slnt' in axes:
        loc['slnt'] = 0.0
    inst = instantiateVariableFont(font, loc, updateFontNames=False)
    inst.save(f'{prefix}-{w}.ttf')
    print(f'{prefix}-{w}.ttf')
