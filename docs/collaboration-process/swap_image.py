"""Replaces the Nth image on a live page with a new PNG, keeping its caption.

    python3 swap_image.py <page_id> <image_index_from_1> <png_path>
"""
import json, sys, urllib.request
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import notion_build as nb

def call(method, path, body=None):
    req = urllib.request.Request(f'https://api.notion.com/v1{path}', method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={'Authorization': f'Bearer {nb.token()}', 'Notion-Version': nb.VERSION, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req) as res:
        return json.loads(res.read())

page_id, index, png = sys.argv[1], int(sys.argv[2]), Path(sys.argv[3])
blocks, cursor = [], None
while True:
    data = call('GET', f'/blocks/{page_id}/children?page_size=100' + (f'&start_cursor={cursor}' if cursor else ''))
    blocks += data['results']
    if not data.get('has_more'):
        break
    cursor = data['next_cursor']
images = [i for i, b in enumerate(blocks) if b['type'] == 'image']
pos = images[index - 1]
old = blocks[pos]
caption = [{'type': 'text', 'text': {'content': t['plain_text'], **({'link': t['text']['link']} if t['text'].get('link') else {})},
            'annotations': t['annotations']} for t in old['image']['caption']]
upload_id = nb.upload(png)
# An update takes the image body without `type`; a new block needs it.
try:
    call('PATCH', f"/blocks/{old['id']}", {'image': {'file_upload': {'id': upload_id}, 'caption': caption}})
    print('patched in place', old['id'])
    current = old['id']
except urllib.error.HTTPError as error:
    image = {'type': 'file_upload', 'file_upload': {'id': upload_id}, 'caption': caption}
    print('in-place update refused:', error.code, error.read().decode()[:300])
    prev = blocks[pos - 1]['id']
    added = call('PATCH', f'/blocks/{page_id}/children', {'children': [{'type': 'image', 'image': image}],
         'position': {'type': 'after_block', 'after_block': {'id': prev}}})
    call('DELETE', f"/blocks/{old['id']}")
    current = added['results'][0]['id']
    print('inserted new image after', prev, 'and deleted', old['id'])
after = call('GET', f'/blocks/{current}')
print('image now:', after['image']['type'], '|', ''.join(t['plain_text'] for t in after['image']['caption'])[:80])
