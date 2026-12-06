import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BEGIN, blockHash, END, findBlock, insertBlock, newFileWithBlock, replaceBlock } from '../lib/blocks.mjs';

const block = (inner) => `${BEGIN}\n${inner}\n${END}`;

test('findBlock tells none, ok and malformed apart', () => {
  assert.equal(findBlock('# Title\n').status, 'none');
  const found = findBlock(`a\n${block('x')}\nb`);
  assert.equal(found.status, 'ok');
  assert.equal(found.inner, '\nx\n');
  assert.equal(findBlock(`${BEGIN}\n${BEGIN}\n${END}`).status, 'malformed');
  assert.equal(findBlock(`${END}\n${BEGIN}`).status, 'malformed');
  assert.equal(findBlock(`${BEGIN}\nno end`).status, 'malformed');
  assert.equal(findBlock(`no begin\n${END}`).status, 'malformed');
});

test('blockHash ignores line endings and surrounding blank lines', () => {
  assert.equal(blockHash('\nx\n'), blockHash('x'));
  assert.equal(blockHash('\r\nx\r\ny\r\n'), blockHash('x\ny'));
  assert.notEqual(blockHash('x'), blockHash('y'));
});

test('insertBlock goes after a Markdown title and keeps the rest byte for byte', () => {
  assert.equal(insertBlock('# Project\n\nIntro.\n', 'rules'), `# Project\n\n${block('rules')}\n\nIntro.\n`);
  assert.equal(insertBlock('# Project\nIntro.\n', 'rules'), `# Project\n\n${block('rules')}\n\nIntro.\n`);
  assert.equal(insertBlock('# Project', 'rules'), `# Project\n\n${block('rules')}\n`);
});

test('insertBlock goes at the top when the file has no title', () => {
  assert.equal(insertBlock('Intro.\n', 'rules'), `${block('rules')}\n\nIntro.\n`);
  assert.equal(insertBlock('## Not a title\n', 'rules'), `${block('rules')}\n\n## Not a title\n`);
});

test('insertBlock and replaceBlock keep Windows line endings', () => {
  const inserted = insertBlock('# P\r\n\r\nX\r\n', 'a\nb');
  assert.equal(inserted, `# P\r\n\r\n${BEGIN}\r\na\r\nb\r\n${END}\r\n\r\nX\r\n`);
  const replaced = replaceBlock(inserted, findBlock(inserted), 'c');
  assert.equal(replaced, `# P\r\n\r\n${BEGIN}\r\nc\r\n${END}\r\n\r\nX\r\n`);
});

test('replaceBlock changes only what is between the markers', () => {
  const text = `before\n${block('old')}\nafter\n`;
  assert.equal(replaceBlock(text, findBlock(text), 'new'), `before\n${block('new')}\nafter\n`);
});

test('newFileWithBlock adds the project section after the block', () => {
  assert.equal(newFileWithBlock('rules', '## Project details\n\n| a |\n'), `${block('rules')}\n\n## Project details\n\n| a |\n`);
  assert.equal(newFileWithBlock('rules'), `${block('rules')}\n`);
});
