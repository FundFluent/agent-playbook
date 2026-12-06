"""Renders the page blocks to Markdown so a reader agent (who cannot see images) can test the document."""
import sys
sys.path.insert(0, '.')
import notion_build as nb
from content import page


def text(rt):
    out = ''
    for t in rt:
        c = t['text']['content']
        a = t.get('annotations', {})
        if a.get('code'):
            c = f'`{c}`'
        if a.get('bold'):
            c = f'**{c}**'
        if t['text'].get('link'):
            c = f"[{c}]({t['text']['link']['url']})"
        out += c
    return out


def render(blocks):
    lines, n = [], 0
    for b in blocks:
        kind = b['type']
        body = b[kind]
        if kind != 'numbered_list_item':
            n = 0
        if kind == 'heading_2':
            lines += ['', f"## {text(body['rich_text'])}", '']
        elif kind == 'heading_3':
            lines += ['', f"### {text(body['rich_text'])}", '']
        elif kind == 'paragraph':
            lines += [text(body['rich_text']), '']
        elif kind == 'bulleted_list_item':
            lines.append(f"- {text(body['rich_text'])}")
        elif kind == 'numbered_list_item':
            n += 1
            lines.append(f"{n}. {text(body['rich_text'])}")
        elif kind == 'quote':
            lines += ['', f"> {text(body['rich_text'])}", '']
        elif kind == 'image':
            lines += ['', f"[Image: {text(body['caption'])}]", '']
        elif kind == 'table':
            rows = [[text(cell) for cell in r['table_row']['cells']] for r in body['children']]
            lines.append('| ' + ' | '.join(rows[0]) + ' |')
            lines.append('|' + '---|' * len(rows[0]))
            for r in rows[1:]:
                lines.append('| ' + ' | '.join(r) + ' |')
            lines.append('')
    return '\n'.join(lines)


lang = sys.argv[1]
up = {k: 'x' for k in ['overview', 'branches', 'product', 'hotfix', 'compare', 'release', 'actions']}
title, _, items = page(lang, up, 'https://example.com/en')
print(f'# {title}\n')
print(render(nb.flatten(items)))
