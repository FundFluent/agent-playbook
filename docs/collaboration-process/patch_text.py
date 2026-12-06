"""Copies one edited text block from content.py / content_cn.py onto its live page.

    python3 patch_text.py <en|zh|zh-cn> <page_id> "<snippet of the old text>" "<snippet of the new text>"

Edit the source first. The script finds the live block that still contains the old snippet and the source block
that contains the new snippet, then gives the live block the source block's rich text, so page and source stay
identical. Refuses unless each snippet matches exactly one block. Table cells and toggle children are not searched.
"""
import json, sys, urllib.request
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import notion_build as nb
from content import page


def call(method, path, body=None):
    req = urllib.request.Request(f'https://api.notion.com/v1{path}', method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={'Authorization': f'Bearer {nb.token()}', 'Notion-Version': nb.VERSION, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req) as res:
        return json.loads(res.read())


def walk(block_id):
    cursor = None
    while True:
        data = call('GET', f'/blocks/{block_id}/children?page_size=100' + (f'&start_cursor={cursor}' if cursor else ''))
        for block in data['results']:
            yield block
            if block.get('has_children'):
                yield from walk(block['id'])
        if not data.get('has_more'):
            return
        cursor = data['next_cursor']


def text(block, key):
    return ''.join(t[key] if key == 'plain_text' else t['text']['content']
                   for t in block[block['type']].get('rich_text', []))


lang, page_id, old, new = sys.argv[1:5]
uploads = {key: 'x' for key in ('overview', 'branches', 'product', 'hotfix', 'compare', 'release', 'actions')}
_, _, items = page(lang, uploads)
source = [b for b in nb.flatten(items) if new in text(b, 'content')]
live = [b for b in walk(page_id) if old in text(b, 'plain_text')]
if len(source) != 1 or len(live) != 1:
    raise SystemExit(f'source matches: {len(source)}, live matches: {len(live)}; expected exactly one each')
kind = live[0]['type']
if source[0]['type'] != kind:
    raise SystemExit(f'type mismatch: live {kind}, source {source[0]["type"]}')
rich = source[0][kind]['rich_text']
if any(nb.is_anchor(item) for item in rich):
    rich = nb.resolve(rich, nb.section_targets(page_id))
call('PATCH', f"/blocks/{live[0]['id']}", {kind: {'rich_text': rich}})
print(kind, 'before:', text(live[0], 'plain_text'))
print(kind, 'after: ', text(call('GET', f"/blocks/{live[0]['id']}"), 'plain_text'))
