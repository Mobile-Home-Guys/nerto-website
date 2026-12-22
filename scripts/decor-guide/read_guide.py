"""Turn the decor guide into manufacturer -> groups (section, heading, pictured items, bullet items)."""
import sys, json, re, logging, pdfplumber
logging.disable(logging.WARNING)
MAP = {'\ue088': '-', '\ue081': '(', '\ue082': ')', '\ue09f': '×', '\u02ee': '"', '\u02bc': "'", '\ue089': '–', '\ue092': ':', '\u00a0': ' '}
def fix(t):
    for a, b in MAP.items(): t = t.replace(a, b)
    return re.sub(r'\s+', ' ', t).strip()
COLS = [36, 145.5, 255, 364.5, 474]
pdf = pdfplumber.open(sys.argv[1])
makers = []
cur = None; sec = None; grp = None
for pn, p in enumerate(pdf.pages, 1):
    words = [w for w in p.extract_words(extra_attrs=['size', 'fontname'], x_tolerance=1.5) if w['top'] < 760]
    for w in words: w['text'] = fix(w['text'])
    heads = {}
    for w in words:
        if 'Bold' in w['fontname'] and w['size'] >= 9:
            heads.setdefault((round(w['top']), round(w['size'])), []).append(w)
    heads = [dict(top=t, size=s, text=fix(' '.join(x['text'] for x in sorted(ws, key=lambda x: x['x0'])))) for (t, s), ws in sorted(heads.items())]
    imgs = [dict(x0=i['x0'], top=i['top'], x1=i['x1'], bottom=i['bottom']) for i in p.images]
    bullets = [c for c in p.curves if c['x1'] - c['x0'] < 6 and c['bottom'] - c['top'] < 6]
    body = [w for w in words if not ('Bold' in w['fontname'] and w['size'] >= 9)]
    events = [('H', h['top'], h) for h in heads] + [('I', i['top'], i) for i in imgs] + [('B', b['top'], b) for b in bullets]
    events.sort(key=lambda e: (round(e[1]), e[2].get('x0', 0) if e[0] != 'H' else -1))
    tops_heads = sorted(h['top'] for h in heads)
    def next_head(y): return min([t for t in tops_heads if t > y + 1] + [800])
    for kind, top, e in events:
        if kind == 'H':
            if e['size'] >= 30 and pn > 1:
                cur = dict(name=e['text'], first=pn, groups=[]); makers.append(cur); sec = None; grp = None
            elif e['size'] >= 18 and cur:
                sec = e['text']; grp = dict(section=sec, heading=None, page=pn, cells=[], bullets=[], text=[]); cur['groups'].append(grp)
            elif cur and sec:
                grp = dict(section=sec, heading=e['text'], page=pn, cells=[], bullets=[], text=[]); cur['groups'].append(grp)
        elif kind == 'I' and grp is not None:
            i = e
            cx = (i['x0'] + i['x1']) / 2
            lim = min([next_head(i['bottom'])] + [j['top'] for j in imgs if j['top'] > i['bottom'] + 2])
            if i['x1'] - i['x0'] < 160:
                col = min(COLS, key=lambda c: abs(c + 50 - cx)); xa, xb = col - 3, col + 106
            else:
                xa, xb = i['x0'] - 3, i['x1']; lim = min(lim, i['bottom'] + 60)
            cw = [w for w in body if w['size'] < 9 and i['bottom'] - 1 <= w['top'] < lim and xa <= w['x0'] < xb]
            for w in cw: w['used'] = 1
            cw.sort(key=lambda w: (round(w['top']), w['x0']))
            grp['cells'].append(dict(page=pn, box=[i['x0'], i['top'], i['x1'], i['bottom']], caption=fix(' '.join(w['text'] for w in cw))))
        elif kind == 'B' and grp is not None:
            b = e
            left = b['x0'] < 300
            xa, xb = (b['x0'] + 5, 306) if left else (b['x0'] + 5, 600)
            same = sorted([c['top'] for c in bullets if (c['x0'] < 300) == left and c['top'] > b['top'] + 2])
            lim = min(same + [next_head(b['top'])] + [j['top'] for j in imgs if j['top'] > b['top'] and ((j['x0'] < 300) == left)])
            cw = [w for w in body if b['top'] - 6 <= w['top'] < lim - 5.5 and xa <= w['x0'] < xb and not w.get('used')]
            for w in cw: w['used'] = 1
            cw.sort(key=lambda w: (round(w['top']), w['x0']))
            t = fix(' '.join(w['text'] for w in cw))
            if t: grp['bullets'].append(t)
    # leftover body text per group on this page (notes)
    for g in (cur['groups'] if cur else []):
        pass
    left = [w for w in body if not w.get('used') and w['size'] < 10]
    if grp is not None and left:
        lines = {}
        for w in left: lines.setdefault(round(w['top']), []).append(w)
        # attach each line to the group whose heading is the last one above it
        for t, ws in sorted(lines.items()):
            txt = fix(' '.join(x['text'] for x in sorted(ws, key=lambda x: x['x0'])))
            gs = [g for g in cur['groups'] if g['page'] == pn and True]
            target = None
            for g in cur['groups']:
                if g['page'] < pn or (g['page'] == pn and g.get('htop', 0) <= t): target = g
            (grp if target is None else grp)['text'].append(txt)
json.dump(makers, open(sys.argv[2], 'w'), indent=1)
for m in makers:
    print(m['name'], m['first'], len(m['groups']), sum(len(g['cells']) for g in m['groups']), sum(len(g['bullets']) for g in m['groups']))
