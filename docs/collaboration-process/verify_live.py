"""Reads a live Notion page back (recursively) and reports block counts, images, forbidden words and links.

Needs NOTION_TOKEN, and a .forbidden-words file beside this script with the product, company and people names
that must not appear on the pages (see .forbidden-words.example). The generic words below are checked as well.

    python3 verify_live.py <page_id> [<page_id> ...]
"""
import json, re, sys, urllib.request
from pathlib import Path

import notion_build as nb

GENERIC = r'client|客戶|客户|PM\b|vercel|trello'
EMOJI = re.compile('[\U0001F300-\U0001FAFF☀-➿]|—')
XREF = re.compile(r'\b[Ss]ection \d+|\bStep \d+|第 ?\d+ ?[節节]|步[驟骤] ?\d+')


def forbidden():
    path = Path(__file__).parent / '.forbidden-words'
    if not path.exists():
        raise SystemExit(f'{path.name} is missing: copy .forbidden-words.example to {path.name} and list the names to look for.')
    words = [line.strip() for line in path.read_text(encoding='utf-8').splitlines() if line.strip() and not line.startswith('#')]
    return re.compile('|'.join([GENERIC, *map(re.escape, words)]), re.I)


FORBIDDEN = forbidden()


def get(path):
    req = urllib.request.Request(f'https://api.notion.com/v1{path}', headers={
        'Authorization': f'Bearer {nb.token()}', 'Notion-Version': nb.VERSION})
    with urllib.request.urlopen(req) as res:
        return json.loads(res.read())


def walk(block_id):
    cursor = None
    while True:
        data = get(f'/blocks/{block_id}/children?page_size=100' + (f'&start_cursor={cursor}' if cursor else ''))
        for block in data['results']:
            yield block
            if block.get('has_children'):
                yield from walk(block['id'])
        if not data.get('has_more'):
            return
        cursor = data['next_cursor']


def fields(block):
    body = block[block['type']]
    if block['type'] == 'table_row':
        return body['cells']
    return [body[key] for key in ('rich_text', 'caption') if key in body]


for page_id in sys.argv[1:]:
    page = get(f'/pages/{page_id}')
    title = ''.join(t['plain_text'] for t in page['properties']['title']['title'])
    kinds, images, hits, heading_ids, hrefs = {}, [], [], set(), []
    xref_total = xref_linked = 0
    unlinked = []
    for b in walk(page_id):
        kinds[b['type']] = kinds.get(b['type'], 0) + 1
        if b['type'].startswith('heading'):
            heading_ids.add(b['id'].replace('-', ''))
        if b['type'] == 'image':
            images.append((b['image']['type'], ''.join(t['plain_text'] for t in b['image'].get('caption', []))[:60]))
        if b['type'] == 'callout' and b['callout'].get('icon', {}).get('type') == 'emoji':
            hits.append(('callout-emoji', b['callout']['icon']['emoji']))
        text = ' | '.join(''.join(t['plain_text'] for t in field) for field in fields(b))
        for m in FORBIDDEN.finditer(text):
            hits.append(('word', m.group(0), text[max(0, m.start()-30):m.end()+30]))
        if EMOJI.search(text):
            hits.append(('emoji/dash', text[:80]))
        if b['type'].startswith('heading'):
            continue
        for field in fields(b):
            for t in field:
                found = len(XREF.findall(t['plain_text']))
                xref_total += found
                if t.get('href') and found:
                    xref_linked += found
                    hrefs.append(t['href'])
                elif found:
                    unlinked.append(t['plain_text'][:50])
    bad_targets = [h for h in hrefs if page_id.replace('-', '') not in h or h.split('#')[-1] not in heading_ids]
    print(f'\n=== {title}  (in_trash={page.get("in_trash")}, icon={page.get("icon")})')
    print('blocks:', sum(kinds.values()), dict(sorted(kinds.items())))
    print('images:', len(images))
    for kind, cap in images:
        print('  ', kind, '|', cap)
    print('hits:', hits if hits else 'none')
    print(f'references linked: {xref_linked}/{xref_total}', '| unlinked:', unlinked or 'none', '| bad targets:', bad_targets or 'none')
