// The managed block: the part of AGENTS.md and CLAUDE.md that the playbook owns.
// Everything outside the markers belongs to the project and is never rewritten, except a line that
// repeats one of the block's own imports (see dropDuplicateImports).
import { sha256, toLF } from './util.mjs';

export const BEGIN = '<!-- agent-playbook:begin -->';
export const END = '<!-- agent-playbook:end -->';

function positions(text, marker) {
  const found = [];
  for (let at = text.indexOf(marker); at !== -1; at = text.indexOf(marker, at + marker.length)) found.push(at);
  return found;
}

/** Locates the block. Offsets refer to the text exactly as given. */
export function findBlock(text) {
  const begins = positions(text, BEGIN);
  const ends = positions(text, END);
  if (begins.length === 0 && ends.length === 0) return { status: 'none' };
  if (begins.length !== 1 || ends.length !== 1 || ends[0] < begins[0]) {
    return { status: 'malformed', reason: `expected one ${BEGIN} followed by one ${END}` };
  }
  return {
    status: 'ok',
    start: begins[0],
    end: ends[0] + END.length,
    inner: text.slice(begins[0] + BEGIN.length, ends[0]),
  };
}

export function blockHash(inner) {
  return sha256(toLF(inner).trim());
}

function render(inner) {
  return `${BEGIN}\n${toLF(inner).trim()}\n${END}`;
}

function lineEndingOf(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

/** Swaps the block's content, keeping the file's line endings and everything around it. */
export function replaceBlock(text, found, inner) {
  const eol = lineEndingOf(text);
  return text.slice(0, found.start) + render(inner).replace(/\n/g, eol) + text.slice(found.end);
}

/**
 * Adds the block to a file that has none. It goes right after the title when the file opens with a
 * Markdown H1, so the file still starts with its own name; otherwise it goes at the top, where agents
 * read first. The rest of the file is kept byte for byte.
 */
export function insertBlock(text, inner) {
  const eol = lineEndingOf(text);
  const block = render(inner).replace(/\n/g, eol);
  const firstBreak = text.indexOf('\n');
  const firstLine = (firstBreak === -1 ? text : text.slice(0, firstBreak)).replace(/\r$/, '');
  if (!/^# \S/.test(firstLine)) return `${block}${eol}${eol}${text}`;
  const title = firstBreak === -1 ? `${text}${eol}` : text.slice(0, firstBreak + 1);
  const rest = firstBreak === -1 ? '' : text.slice(firstBreak + 1);
  if (rest === '') return `${title}${eol}${block}${eol}`;
  return `${title}${eol}${block}${eol}${rest.startsWith(eol) ? '' : eol}${rest}`;
}

/**
 * Removes the lines outside the block that repeat one of its `@file` imports, such as the `@AGENTS.md`
 * that many CLAUDE.md files already have, so the file is not imported twice. Fenced code is left
 * alone, since Claude Code does not import from it. When a removal would leave two blank lines in a
 * row, or a blank line at the end of the file, one of them goes too; nothing else changes.
 */
export function dropDuplicateImports(text, inner) {
  const imports = new Set(toLF(inner).split('\n').map((line) => line.trim()).filter((line) => /^@\S+$/.test(line)));
  const found = findBlock(text);
  if (imports.size === 0 || found.status !== 'ok') return { text, removed: [] };
  const firstBlockLine = text.slice(0, found.start).split('\n').length - 1;
  const lastBlockLine = text.slice(0, found.end).split('\n').length - 1;
  const lines = text.split('\n');
  const bare = (line) => line.replace(/\r$/, '');
  const kept = [];
  const removed = [];
  let inFence = false;
  let collapse = false;
  lines.forEach((line, index) => {
    const inBlock = index >= firstBlockLine && index <= lastBlockLine;
    if (!inBlock && /^\s*(```|~~~)/.test(bare(line))) inFence = !inFence;
    if (!inBlock && !inFence && imports.has(bare(line).trim())) {
      removed.push(bare(line).trim());
      collapse = kept.length === 0 || bare(kept[kept.length - 1]) === '';
      return;
    }
    if (collapse && bare(line) === '') {
      collapse = false;
      // The last element is what follows the final newline: keep it and drop the blank line before.
      if (index !== lines.length - 1) return;
      kept.pop();
    }
    collapse = false;
    kept.push(line);
  });
  return removed.length === 0 ? { text, removed } : { text: kept.join('\n'), removed };
}

/** A new file holding the block, plus an optional section outside it for the project to fill in. */
export function newFileWithBlock(inner, tail = '') {
  return `${render(inner)}\n${tail ? `\n${toLF(tail).trim()}\n` : ''}`;
}
