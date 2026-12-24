"""Lay out the extra words in src/rush.json from the lettering already in the deck.

Needs NumPy; run from the repo root after changing the words or adding a font:

  python3 scripts/add-words.py

The first three words on each line of "words" are drawn artwork. Every later word
reuses those letter images, so it adds a few numbers to the page and no pictures.
In a reused letter the image is a [line, word, letter] reference. New words can only
use letters that appear in the drawn ones.
"""
import json
import numpy as np

DRAWN = 3
WIDTH, HEIGHT = 906, 291

def fit(rows, size, prior=1e-4):
    """Weighted least squares; rows are ({unknown: factor}, value, weight)."""
    a = np.zeros((len(rows) + size, size))
    b = np.zeros(len(rows) + size)
    for i, (terms, value, weight) in enumerate(rows):
        for k, factor in terms.items():
            a[i, k] = factor * weight
        b[i] = value * weight
    a[len(rows):] = np.eye(size) * prior
    return np.linalg.lstsq(a, b, rcond=None)[0]

def measure(drawn):
    """Recover each letter's size, height on the line and side gaps at one scale."""
    chars = sorted({c for text, *_ in drawn for c in text})
    at = {c: i for i, c in enumerate(chars)}
    n, words = len(chars), len(drawn)
    rows = []
    for k, (text, sample, _) in enumerate(drawn):
        for c, (_, _, w, h, *_) in zip(text, sample['letters']):
            rows.append(({k: 1, words + at[c]: 1}, np.log(h), h))
            rows.append(({k: 1, words + n + at[c]: 1}, np.log(w), w))
    solved = fit(rows, words + 2 * n)
    scale = np.exp(solved[:words])
    high, wide = np.exp(solved[words:words + n]), np.exp(solved[words + n:])

    tops, gaps, pairs = [], [], {}
    for k, (text, sample, _) in enumerate(drawn):
        letters = sample['letters']
        for c, (_, y, *_) in zip(text, letters):
            tops.append(({k: 1, words + at[c]: 1}, y / scale[k], scale[k]))
        for i in range(len(text) - 1):
            a, b = text[i:i + 2]
            gap = (letters[i + 1][0] - letters[i][0] - letters[i][2]) / scale[k]
            gaps.append(({at[a]: 1, n + at[b]: 1}, gap, scale[k]))
            pairs.setdefault(a + b, []).append(gap)
    top = fit(tops, words + n)[words:]
    # Gaps are relative to the typical one, so a letter never seen mid-word gets that.
    typical = np.median([value for _, value, _ in gaps])
    side = fit([(t, value - typical, w) for t, value, w in gaps], 2 * n, .3 * scale.mean())

    # Reuse the sharpest drawing of each letter.
    source = {}
    for text, sample, (line, word) in drawn:
        for i, (c, letter) in enumerate(zip(text, sample['letters'])):
            if letter[3] > source.get(c, (0,))[0]:
                source[c] = (letter[3], [line, word, i])
    gap = lambda a, b: np.mean(pairs[a + b]) if a + b in pairs else typical + side[at[a]] + side[n + at[b]]
    return {c: (wide[i], high[i], top[i], source[c][1]) for c, i in at.items()}, gap

def layout(text, glyphs, gap):
    missing = set(text) - set(glyphs)
    if missing:
        raise SystemExit(f'{text}: no drawn letter for {" ".join(sorted(missing))}')
    x, boxes = 0, []
    for i, c in enumerate(text):
        w, h, y, src = glyphs[c]
        if i:
            x += gap(text[i - 1], c)
        boxes.append((x, y, w, h, src))
        x += w
    left, top = min(b[0] for b in boxes), min(b[1] for b in boxes)
    w = max(b[0] + b[2] for b in boxes) - left
    h = max(b[1] + b[3] for b in boxes) - top
    s = min(WIDTH / w, HEIGHT / h)
    px = lambda v: round(float(v * s))
    return {'w': px(w), 'h': px(h), 'letters': [
        [px(x - left), px(y - top), px(bw), px(bh), src, i] for i, (x, y, bw, bh, src) in enumerate(boxes)]}

def main():
    with open('src/rush.json', encoding='utf8') as f:
        deck = json.load(f)
    with open('src/more-fonts.json', encoding='utf8') as f:
        more = json.load(f)
    words = [line.split(' ') for line in deck['words']]
    for font in deck['fonts'] + more:
        drawn = [(words[i][j], font['samples'][i][j], (i, j)) for i in range(len(words)) for j in range(DRAWN)]
        glyphs, gap = measure(drawn)
        for i, line in enumerate(words):
            font['samples'][i] = font['samples'][i][:DRAWN] + [layout(t, glyphs, gap) for t in line[DRAWN:]]
    for path, data in (('src/rush.json', deck), ('src/more-fonts.json', more)):
        with open(path, 'w', encoding='utf8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

main()
