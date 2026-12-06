"""Builds the collaboration-process guide as a Notion page, in one language per run.

Reads NOTION_TOKEN from the environment (never printed), and for a new page NOTION_PARENT_PAGE, the id of the
page to build it under. Uploads the diagrams and screenshots with the File Upload API, then creates the page
and appends its blocks in chunks of 80.

Cross-references are written as [第 7 節](#7) or [Step 3](#step-3). Block ids only exist once the page does,
so the build sends those links as plain text and then links them to the headings ("7. ...", "Step 3 ...").

    python3 notion_build.py en|zh|zh-cn
    python3 notion_build.py link en|zh|zh-cn <page_id>    # link the references on an existing page
"""
import json
import os
import re
import sys
import time
import urllib.request
import uuid
from pathlib import Path

VERSION = '2026-03-11'
HERE = Path(__file__).parent
DIAGRAMS = HERE / 'diagrams'
SHOTS = HERE / 'shots'


def token():
    """Read on first use, so render_md.py runs without a token."""
    value = os.environ.get('NOTION_TOKEN')
    if not value:
        raise SystemExit('Set NOTION_TOKEN to a Notion integration token that can edit the guide pages.')
    return value


def api(method, path, body=None):
    req = urllib.request.Request(
        f'https://api.notion.com/v1{path}',
        method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={'Authorization': f'Bearer {token()}', 'Notion-Version': VERSION, 'Content-Type': 'application/json'},
    )
    try:
        with urllib.request.urlopen(req) as res:
            return json.loads(res.read())
    except urllib.error.HTTPError as error:
        raise SystemExit(f'{method} {path} -> {error.code}: {error.read().decode()[:800]}')


def upload(path: Path) -> str:
    created = api('POST', '/file_uploads', {})
    boundary = uuid.uuid4().hex
    data = path.read_bytes()
    body = (
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{path.name}"\r\n'
        f'Content-Type: image/png\r\n\r\n'
    ).encode() + data + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request(
        f"https://api.notion.com/v1/file_uploads/{created['id']}/send",
        method='POST',
        data=body,
        headers={'Authorization': f'Bearer {token()}', 'Notion-Version': VERSION, 'Content-Type': f'multipart/form-data; boundary={boundary}'},
    )
    try:
        with urllib.request.urlopen(req) as res:
            sent = json.loads(res.read())
    except urllib.error.HTTPError as error:
        raise SystemExit(f'upload {path.name} -> {error.code}: {error.read().decode()[:500]}')
    assert sent['status'] == 'uploaded', sent
    return created['id']


TOKEN_RE = re.compile(r'(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))')


def rt(text):
    """Rich text from a tiny markup: **bold**, `code`, [label](url)."""
    out = []
    for part in TOKEN_RE.split(text):
        if not part:
            continue
        annotations = {}
        link = None
        content = part
        if part.startswith('**') and part.endswith('**'):
            content, annotations = part[2:-2], {'bold': True}
        elif part.startswith('`') and part.endswith('`'):
            content, annotations = part[1:-1], {'code': True}
        elif part.startswith('['):
            label, url = re.match(r'\[([^\]]+)\]\(([^)]+)\)', part).groups()
            content, link = label, {'url': url}
        item = {'type': 'text', 'text': {'content': content, **({'link': link} if link else {})}}
        if annotations:
            item['annotations'] = annotations
        out.append(item)
    return out


def h2(text):
    return {'type': 'heading_2', 'heading_2': {'rich_text': rt(text)}}


def h3(text):
    return {'type': 'heading_3', 'heading_3': {'rich_text': rt(text)}}


def p(text):
    return {'type': 'paragraph', 'paragraph': {'rich_text': rt(text)}}


def bullets(*items):
    return [{'type': 'bulleted_list_item', 'bulleted_list_item': {'rich_text': rt(item)}} for item in items]


def numbered(*items):
    return [{'type': 'numbered_list_item', 'numbered_list_item': {'rich_text': rt(item)}} for item in items]


def prompt(text):
    """A prompt to copy to the AI agent, as a quote block: it wraps, unlike a Notion code block."""
    return {'type': 'quote', 'quote': {'rich_text': [{'type': 'text', 'text': {'content': text}}]}}


def table(rows, header=True):
    width = len(rows[0])
    return {
        'type': 'table',
        'table': {
            'table_width': width,
            'has_column_header': header,
            'has_row_header': False,
            'children': [{'type': 'table_row', 'table_row': {'cells': [rt(cell) for cell in row]}} for row in rows],
        },
    }


def toggle(title, *paragraphs):
    return {'type': 'toggle', 'toggle': {'rich_text': rt(title), 'children': [p(text) for text in paragraphs]}}


def divider():
    return {'type': 'divider', 'divider': {}}


def image(upload_id, caption):
    return {'type': 'image', 'image': {'type': 'file_upload', 'file_upload': {'id': upload_id}, 'caption': rt(caption)}}


def flatten(items):
    out = []
    for item in items:
        if isinstance(item, list):
            out.extend(item)
        else:
            out.append(item)
    return out


def iter_blocks(blocks):
    """Every block, depth first, including table rows and toggle children."""
    for block in blocks:
        yield block
        yield from iter_blocks(block[block['type']].get('children', []))


def rich_fields(block):
    """The rich-text lists a block carries: its text, an image caption, or table cells."""
    body = block[block['type']]
    if block['type'] == 'table_row':
        return body['cells']
    return [body[key] for key in ('rich_text', 'caption') if key in body]


def is_anchor(item):
    link = item.get('text', {}).get('link')
    return bool(link) and link['url'].startswith('#')


def without_anchors(blocks):
    """Copies of the blocks with '#' links dropped, since the API refuses them. The text stays."""
    copied = json.loads(json.dumps(blocks))
    for block in iter_blocks(copied):
        for field in rich_fields(block):
            for item in field:
                if is_anchor(item):
                    del item['text']['link']
    return copied


def live_blocks(block_id):
    cursor = None
    while True:
        data = api('GET', f'/blocks/{block_id}/children?page_size=100' + (f'&start_cursor={cursor}' if cursor else ''))
        for block in data['results']:
            yield block
            if block.get('has_children'):
                yield from live_blocks(block['id'])
        if not data.get('has_more'):
            return
        cursor = data['next_cursor']


def section_targets(page_id):
    """Maps '#7' to heading '7. ...' and '#step-3' to heading 'Step 3' / '步驟 3' / '步骤 3', as block URLs."""
    base = api('GET', f'/pages/{page_id}')['url']
    targets = {}
    for block in live_blocks(page_id):
        kind = block['type']
        if kind not in ('heading_2', 'heading_3'):
            continue
        heading = ''.join(t['plain_text'] for t in block[kind]['rich_text'])
        match = re.match(r'(\d+)\.', heading) if kind == 'heading_2' else re.match(r'(?:Step|步驟|步骤) ?(\d+)', heading)
        if match:
            key = f'#{match.group(1)}' if kind == 'heading_2' else f'#step-{match.group(1)}'
            targets[key] = f"{base}#{block['id'].replace('-', '')}"
    return targets


def resolve(field, targets):
    """A rich-text list with its '#' links pointed at the headings. A missing heading raises KeyError."""
    out = json.loads(json.dumps(field))
    for item in out:
        if is_anchor(item):
            item['text']['link'] = {'url': targets[item['text']['link']['url']]}
    return out


def block_text(block, live):
    """Type plus text, used to pair a source block with the same block on the live page."""
    def text(field):
        return ''.join(t['plain_text'] if live else t['text']['content'] for t in field)
    return block['type'] + '|' + '␟'.join(text(field) for field in rich_fields(block))


def link_sections(lang, page_id):
    from content import page  # noqa: E402

    _, _, items = page(lang, {key: 'x' for key in UPLOAD_KEYS})
    wanted = {block_text(b, live=False): b for b in iter_blocks(flatten(items))
              if any(is_anchor(item) for field in rich_fields(b) for item in field)}
    if not wanted:
        return
    targets = section_targets(page_id)
    linked = 0
    for block in live_blocks(page_id):
        source = wanted.get(block_text(block, live=True))
        if not source:
            continue
        kind = block['type']
        if kind == 'table_row':
            body = {'cells': [resolve(cell, targets) for cell in source[kind]['cells']]}
        elif kind == 'image':
            body = {'caption': resolve(source[kind]['caption'], targets)}
        else:
            body = {'rich_text': resolve(source[kind]['rich_text'], targets)}
        api('PATCH', f"/blocks/{block['id']}", {kind: body})
        linked += 1
    print(f'linked {linked} live blocks; {len(wanted)} source blocks carry references')


UPLOAD_KEYS = ('overview', 'branches', 'product', 'hotfix', 'compare', 'release', 'actions')


def build(lang, en_url=None):
    from content import page  # noqa: E402  (content.py sits beside this file)

    parent = os.environ.get('NOTION_PARENT_PAGE')
    if not parent:
        raise SystemExit('Set NOTION_PARENT_PAGE to the id of the page to build the guide under.')
    files = {
        'overview': DIAGRAMS / f'1-overview-{lang}.png',
        'branches': DIAGRAMS / f'2-prototype-branches-{lang}.png',
        'product': DIAGRAMS / f'3-product-flow-{lang}.png',
        'hotfix': DIAGRAMS / f'4-hotfix-{lang}.png',
        'compare': SHOTS / 'github-compare.png',
        'release': SHOTS / 'github-release-pr.png',
        'actions': SHOTS / 'github-actions.png',
    }
    uploads = {key: upload(path) for key, path in files.items()}
    title, icon, items = page(lang, uploads, en_url)
    blocks = without_anchors(flatten(items))

    first, rest = blocks[:80], blocks[80:]
    body = {
        'parent': {'page_id': parent},
        'properties': {'title': [{'type': 'text', 'text': {'content': title}}]},
        'children': first,
    }
    if icon:
        body['icon'] = {'type': 'emoji', 'emoji': icon}
    created = api('POST', '/pages', body)
    while rest:
        chunk, rest = rest[:80], rest[80:]
        api('PATCH', f"/blocks/{created['id']}/children", {'children': chunk})
        time.sleep(0.4)
    link_sections(lang, created['id'])
    print(json.dumps({'id': created['id'], 'url': created['url'], 'blocks': len(blocks)}))


if __name__ == '__main__':
    sys.path.insert(0, str(HERE))
    if sys.argv[1] == 'link':
        link_sections(sys.argv[2], sys.argv[3])
    else:
        build(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
