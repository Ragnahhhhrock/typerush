"""Render type samples for the game. Needs Pillow with Raqm; run from the repo root.

  python3 scripts/add-fonts.py demo "Arial" path/to/Arial.ttf Example
  python3 scripts/add-fonts.py font "Lobster" path/to/Lobster-Regular.ttf [weight]

"demo" sets the tutorial round for one of the fonts in src/rush.json. "font" adds a
typeface to src/more-fonts.json, or refreshes it if the name is already there. Run
scripts/add-words.py after "font" to lay out the remaining words.
"""
import base64, io, json, sys
from PIL import Image, ImageDraw, ImageFont

DECK = 'src/rush.json'
MORE = 'src/more-fonts.json'
PLAIN = ['-liga', '-clig', '-calt']  # Letters are typed one at a time.
INK = (22, 21, 20)
LEVELS = 16  # 4-bit PNGs keep the page small and still have smooth edges.

def load(path, size, weight=None):
    font = ImageFont.truetype(path, size)
    if weight:
        font.set_variation_by_axes([int(weight)])
    return font

def png(mask):
    img = mask.point(lambda v: round(v * (LEVELS - 1) / 255))
    out = Image.frombytes('P', img.size, img.tobytes())
    out.putpalette(INK * LEVELS)
    buf = io.BytesIO()
    alpha = bytes(round(i * 255 / (LEVELS - 1)) for i in range(LEVELS))
    out.save(buf, 'PNG', transparency=alpha, bits=4, optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()

def glyphs(text, font):
    """Each letter's ink box and mask, positioned with kerning."""
    pad = font.size
    result = []
    for i, char in enumerate(text):
        x = font.getlength(text[:i + 1], features=PLAIN) - font.getlength(char, features=PLAIN)
        mask = Image.new('L', (font.size * 4, font.size * 4))
        ImageDraw.Draw(mask).text((pad + x % 1, pad), char, font=font, fill=255, features=PLAIN)
        box = mask.getbbox()
        result.append((int(x) + box[0], box[1], mask.crop(box)))
    left = min(g[0] for g in result)
    top = min(g[1] for g in result)
    return [(x - left, y - top, m) for x, y, m in result]

def extent(items):
    return max(x + m.width for x, _, m in items), max(y + m.height for _, y, m in items)

def model(text, path, weight=None, width=906, height=291):
    w, h = extent(glyphs(text, load(path, 400, weight)))
    size = int(400 * min(width / w, height / h))
    items = glyphs(text, load(path, size, weight))
    w, h = extent(items)
    return {'w': w, 'h': h, 'letters': [[x, y, m.width, m.height, png(m), i] for i, (x, y, m) in enumerate(items)]}

def example(path, weight=None):
    items = glyphs('Aa', load(path, 400, weight))
    w, h = extent(items)
    items = glyphs('Aa', load(path, int(400 * min(182 / w, 116 / h)), weight))
    card = Image.new('L', extent(items))
    for x, y, m in items:
        card.paste(255, (x, y), m)
    return png(card)

def read(path):
    with open(path, encoding='utf8') as f:
        return json.load(f)

def write(path, data):
    with open(path, 'w', encoding='utf8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

def main():
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    deck = read(DECK)
    command, *args = sys.argv[1:]
    if command == 'demo':
        name, path, word = args
        entry = {'font': name, 'text': word, 'sample': model(word, path)}
        deck['demos'] = [d for d in deck.get('demos', []) if d['font'] != name] + [entry]
        write(DECK, deck)
    elif command == 'font':
        name, path, *weight = args
        entry = {
            'samples': [[model(w, path, *weight) for w in line.split(' ')[:3]] for line in deck['words']],
            'example': example(path, *weight),
            'name': name,
        }
        write(MORE, [f for f in read(MORE) if f['name'] != name] + [entry])
    else:
        sys.exit(__doc__)

main()
