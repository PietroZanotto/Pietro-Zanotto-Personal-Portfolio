#!/usr/bin/env python3
"""Build the design project pages from their data files.

    python3 tools/build_projects.py

Reads  design/projects/data/<slug>.json   (one file per project)
Writes design/projects/<slug>.html        (static HTML: the full case study stays in the DOM)

Each page opens on the overview (p1 · hero · p2 · second) with a
"→ see the full project ↓" button that expands the long-form sections below.
Projects are ordered by "number"; prev/next footer links follow that order.
No dependencies: standard library only.
"""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECTS = ROOT / 'design' / 'projects'
DATA = PROJECTS / 'data'

esc = html.escape


def media(m, eager=False):
    """Overview image: plain rectangle, 5px radius (CSS), on cols 2–5."""
    if not m:
        return ''
    loading = 'eager' if eager else 'lazy'
    return (f'      <figure class="pz-ov__media"><img src="{esc(m["src"])}" alt="{esc(m["alt"])}" '
            f'width="{m["width"]}" height="{m["height"]}" loading="{loading}" decoding="async" /></figure>\n')


def section(sec, first):
    blocks = sec['blocks']
    focus = ' tabindex="-1"' if first else ''   # the expand button moves focus here
    out = [f'      <section class="pz-sec"><h2 class="pz-block__label" style="grid-row:1 / span {len(blocks)}"'
           f'{focus}>{esc(sec["label"])}</h2>']
    for k, b in enumerate(blocks, 1):
        vis = f'<div class="pz-block__vis">{b["vis"]}</div>' if b.get('vis') else ''
        out.append(f'<div class="pz-block" style="grid-row:{k}"><div class="pz-block__body">{b["body"]}</div>{vis}</div>')
    out.append('</section>\n')
    return ''.join(out)


def footer(prev, nxt):
    p = f'<a class="pz-footer__nav pz-footer__nav--prev" href="{prev["slug"]}.html">← {esc(prev["title"])}</a>' if prev else ''
    n = f'<a class="pz-footer__nav pz-footer__nav--next" href="{nxt["slug"]}.html">{esc(nxt["title"])} →</a>' if nxt else ''
    return f'''  <footer class="pz-footer">
    {p}<img src="../../logo/logo-footer.png" alt="Pietro Zanotto" />{n}
  </footer>
'''


def page(d, prev, nxt):
    ov = d['overview']
    full = ''.join(section(s, i == 0) for i, s in enumerate(d['full']))
    title_case = d['title'].title() if d['title'].isupper() and len(d['title']) > 3 else d['title']
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Pietro Zanotto — {esc(title_case)}</title>
  <meta name="description" content="{esc(d['title'])} · {esc(d['category'])} · {esc(d['year'])}. {esc(ov['p1'][:140].rsplit(' ', 1)[0])}…" />
  <link rel="preload" href="../../fonts/HelveticaNowDisplay-Medium.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="../css/design.css" />
  <script>try{{if(sessionStorage.getItem('pz-open')){{sessionStorage.removeItem('pz-open');document.documentElement.classList.add('is-opening')}}}}catch(e){{}}</script>
</head>
<body data-base="../" class="is-project" data-view="work">
  <header class="pz-header pz-grid">
    <a class="pz-header__photo" href="../../photography/pagine/reportage.html"><span class="pz-desk">Also a photographer :)</span><span class="pz-mob">Photo</span></a>
    <div class="pz-header__tabs pz-tabs" role="group" aria-label="Work or About me">
      <button type="button" data-tab="work" aria-pressed="true">Work</button>
      <button type="button" data-tab="about" aria-pressed="false">About Me</button>
    </div>
    <button type="button" class="pz-header__web pz-switch" role="switch" aria-checked="false" data-switch="print"><span class="pz-switch__track"><span class="pz-switch__knob"></span></span>Print</button>
    <a class="pz-header__contact" href="mailto:pietrozanotto@hotmail.com" aria-label="Contact me"><span class="pz-desk">Contact me*</span><svg class="pz-mob pz-mail" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="2.75" y="5.25" width="18.5" height="13.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3.5 6.5 12 13l8.5-6.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></a>
  </header>
  <main class="pz-project pz-sheet">
    <div class="pz-sheet__head">
      <span>{esc(d['number'])}</span><h1>{esc(d['title'])}</h1><span class="pz-sheet__cat">{esc(d['category'])}</span><span class="pz-sheet__year">{esc(d['year'])}</span>
    </div>
    <div class="pz-ov">
      <p class="pz-ov__text">{esc(ov['p1'])}</p>
{media(ov.get('hero'), eager=True)}      <p class="pz-ov__text">{esc(ov['p2'])}</p>
{media(ov.get('second'))}      <button type="button" class="pz-more" aria-expanded="false" aria-controls="full-project"><span class="pz-more__label" data-open="see the full project ↓" data-close="hide the full project ↑">see the full project ↓</span></button>
    </div>
    <div class="pz-full" id="full-project" role="region" aria-label="Full project" hidden>
      <hr class="pz-full__rule" />
      <div class="pz-full__body">
{full}      </div>
    </div>
  </main>
{footer(prev, nxt)}
  <script src="../js/design.js"></script>
</body>
</html>
'''


def main():
    items = sorted((json.loads(p.read_text()) for p in DATA.glob('*.json')), key=lambda d: d['number'])
    for i, d in enumerate(items):
        prev = items[i - 1] if i > 0 else None
        nxt = items[i + 1] if i + 1 < len(items) else None
        out = PROJECTS / f'{d["slug"]}.html'
        out.write_text(page(d, prev, nxt))
        print('wrote', out.relative_to(ROOT))


if __name__ == '__main__':
    main()
