"""Build the narrated, standalone HTML files for local presentation review."""
import base64
import json
import re
from argparse import ArgumentParser
from pathlib import Path
from tempfile import TemporaryDirectory

from build_brief import ROOT, SRC, build as national
from build_fujian_brief import build as fujian


def build(output, decks):
    output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as work:
        for name in decks:
            landing = Path(work) / f'{name}-brief.html'
            (national if name == 'national' else fujian)(landing)
            html = landing.read_text(encoding='utf-8')

            styles = ['cinema.css', f'cinema-{name}.css', 'cinema-film.css']
            css = '\n'.join((SRC / path).read_text(encoding='utf-8') for path in styles)
            scripts = ['cinema-film.js', 'cinema-join.js', f'cinema-{name}.js', 'cinema-stage.js']
            files = ({'wardMeal': 'wardMeal', 'homeMeal': 'homeMeal', 'teaspoon': 'teaspoon',
                      'nutritionJournal': 'home', 'openJournal': 'journal', 'neighbourhood': 'community'}
                     if name == 'national' else {'clinicalReader': 'clinicalReader', 'clinicalFolio': 'fj-folio-open'})
            assets = {}
            for key, stem in files.items():
                raw = (SRC / 'cinema-plates' / f'{stem}.webp').read_bytes()
                assets[key] = 'data:image/webp;base64,' + base64.b64encode(raw).decode('ascii')
            asset_tag = f'<script type="application/json" id="presentation-plates">{json.dumps(assets)}</script>'
            js = '\n'.join((SRC / path).read_text(encoding='utf-8') for path in scripts)

            if name == 'national':
                groups = [('政策方向', [1, 8, 9]), ('医院实践', [2, 3, 4, 5, 6, 7]), ('展望与机会', [11, 12, 10])]
            else:
                groups = [('三院现况', [1, 2, 3, 4, 5]), ('横向对照', [8, 9]), ('院内试点', [6, 7, 10, 11])]
            order = [chapter for _, chapters in groups for chapter in chapters]
            if sorted(order) != list(range(1, len(order) + 1)):
                raise ValueError('Every narrated chapter must appear once')
            group_lengths = ','.join(str(len(chapters)) for _, chapters in groups)
            group_titles = ','.join(label for label, _ in groups)
            attrs = (f'data-chapter-order="{",".join(map(str, order))}" '
                     f'data-group-sizes="{group_lengths}" data-group-names="{group_titles}"')
            html = html.replace('<main id="slides">', f'<main id="slides" {attrs}>', 1)

            font = (SRC / 'brief-font/noto-sans-sc-cinema.woff2').read_bytes()
            font_url = 'data:font/woff2;base64,' + base64.b64encode(font).decode('ascii')
            html = re.sub(r'data:font/woff2;base64,[A-Za-z0-9+/=]+', font_url, html, count=1)
            serif = (SRC / 'brief-font/noto-serif-sc-cinema.woff2').read_bytes()
            serif_url = 'data:font/woff2;base64,' + base64.b64encode(serif).decode('ascii')
            css = ("@font-face{font-family:'Brief Serif SC';src:url('" + serif_url
                   + "') format('woff2');font-weight:200 900;font-style:normal;font-display:swap}" + css)
            license_text = (SRC / 'brief-font/OFL-noto-serif-sc.txt').read_text(encoding='utf-8')
            html = html.replace('</head>', f'<script type="text/plain" id="serif-license">{license_text}</script></head>', 1)
            html = html.replace('</head>', f'<link rel="icon" href="data:,"><style>{css}</style>\n</head>', 1)
            html = html.replace('</body>', f'{asset_tag}<script data-cinema="{name}">{js}</script>\n</body>', 1)

            dest = output / landing.name
            dest.write_text(html, encoding='utf-8')
            print(dest)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'dist' / 'cinema')
    parser.add_argument('--deck', choices=['national', 'fujian'], action='append')
    args = parser.parse_args()
    build(args.output, args.deck or ('national', 'fujian'))
