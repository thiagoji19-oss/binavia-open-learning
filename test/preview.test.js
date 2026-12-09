const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { checkPassport, hasIndependentConditions } = require('../test-support/passport-contract.js');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const sample = JSON.parse(read('passport/example.json'));
const rows = JSON.parse(read('test/learner-files.json'));
const domains = ['EX', 'LA', 'PR', 'SD'];
const reservedId = /\b(?:EX|LA|PR|SD)-(?:R|T)\b/;
const links = /\[[^\]\n]+\]\(([^\s)]+)\)/g;

function filesUnder(directory) {
  return fs.readdirSync(path.join(root, directory), { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.'))
    .flatMap((entry) => {
      const target = path.posix.join(directory, entry.name);
      return entry.isDirectory() ? filesUnder(target) : [target];
    });
}

function localLinks(file, content) {
  return [...content.matchAll(links)].map(([, href]) => href)
    .filter((href) => !href.startsWith('https://') && !href.startsWith('#'))
    .map((href) => path.posix.normalize(path.posix.join(path.posix.dirname(file), decodeURIComponent(href.split('#')[0]))));
}

function assessment() {
  const record = structuredClone(sample);
  const baseline = record.attempts[1];
  for (const [purpose, id, at, delay] of [
    ['retention', 'delayed', '2026-11-02T12:08:00Z', 1440],
    ['transfer', 'different-context', '2026-11-02T12:10:00Z', 1442],
  ]) {
    record.items.push({ ...record.items[1], id, purpose });
    record.attempts.push({
      ...baseline, id, itemId: id, purpose, at, baselineAttemptId: baseline.id, delayMinutes: delay,
    });
    record.feedback.push({
      ...record.feedback[1], id: 'f-' + id, attemptId: id, at, action: 'Use a new checked item.',
    });
  }
  return record;
}

test('all local Markdown links resolve inside the tree', () => {
  for (const file of filesUnder('.').filter((entry) => entry.endsWith('.md'))) {
    for (const target of localLinks(file, read(file))) {
      assert.ok(!target.startsWith('../') && !target.startsWith('.private/'), file);
      assert.ok(fs.statSync(path.join(root, target)).isFile(), file + ' links to ' + target);
    }
  }
});

test('the learner allowlist is closed over links and excludes reserved prompts and keys', () => {
  assert.equal(new Set(rows).size, rows.length);
  assert.ok(rows.includes('README.md') && rows.includes('README.pt-BR.md'));
  assert.ok(rows.includes('LICENSE') && rows.includes('NOTICE.md'));
  assert.match(read('LICENSE'), /^MIT License\n\nCopyright \(c\) 2026 /);
  const reservedPrompts = ['retention', 'transfer'].flatMap((mode) =>
    read('examples/reviewer/' + mode + '.md')
      .split('\n')
      .filter((line) => reservedId.test(line))
      .map((line) => line.split('|')[2].trim()));
  assert.equal(reservedPrompts.length, 8);
  for (const file of rows) {
    assert.ok(!file.startsWith('examples/reviewer/') && !file.startsWith('.private/'), file);
    const text = read(file);
    assert.ok(!reservedId.test(text), file + ' exposes an assessment ID');
    for (const prompt of reservedPrompts) assert.ok(!text.includes(prompt), file + ' exposes a reserved prompt');
    if (!file.endsWith('.md')) continue;
    for (const target of localLinks(file, text)) assert.ok(rows.includes(target), file + ' leaks to ' + target);
  }
});

test('four domains keep first practice, alternatives, reserved items and keys separate', () => {
  for (const [file, suffix] of [
    ['examples/learner.md', '1'], ['examples/alternative.md', '2'],
    ['examples/reviewer/retention.md', 'R'], ['examples/reviewer/transfer.md', 'T'],
  ]) {
    const ids = read(file).match(/\b(?:EX|LA|PR|SD)-(?:1|2|R|T)\b/g);
    assert.deepEqual(ids, domains.map((domain) => domain + '-' + suffix));
  }
  const revealedRule = /residents who are at least 16 years old/i;
  assert.match(read('examples/teaching.md'), revealedRule);
  for (const file of ['examples/learner.md', 'examples/alternative.md', 'examples/reviewer/retention.md']) {
    assert.doesNotMatch(read(file), revealedRule, file);
  }
  assert.ok(!reservedId.test(read('examples/practice-key.md')));
  for (const domain of domains) {
    const keys = read('examples/reviewer/keys.md');
    assert.ok(keys.includes(domain + '-R') && keys.includes(domain + '-T'));
  }
});

test('skill remains a portable text entry and directs to the same manual outcome contract', () => {
  const skill = read('skills/binavia-learning/SKILL.md');
  const heading = skill.match(/^---\nname: ([a-z0-9]+(?:-[a-z0-9]+)*)\ndescription: ([^\n]+)\n---\n/);
  assert.ok(heading);
  assert.equal(heading[1], 'binavia-learning');
  assert.ok(heading[1].length <= 64 && heading[2].length <= 1024);
  const protocol = read('PROTOCOL.md');
  const manual = read('templates/manual.md');
  const assisted = read('templates/assisted.md');
  for (const label of ['correct', 'partial', 'wrong', 'blank', 'invalid', 'indeterminate']) {
    for (const document of [protocol, skill, manual]) assert.match(document, new RegExp('\\b' + label + '\\b', 'i'));
  }
  for (const document of [protocol, skill, manual, assisted]) {
    assert.match(document, /aid/i);
    assert.match(document, /exposure/i);
    assert.match(document, /time with offset|time \+ offset/i);
  }
});

test('the manual walkthrough and practice snapshot retain two distinct attempts', () => {
  checkPassport(sample);
  const table = read('examples/manual-filled.md');
  for (const attempt of sample.attempts) {
    assert.ok(table.includes(attempt.itemId));
    assert.ok(table.includes(attempt.response));
  }
  const manual = read('templates/manual.md');
  assert.match(manual, /each retest, write the actual new response .{0,120}before.{0,80}correction/i);
  assert.match(manual, /Preserve the earlier response and its aid and exposure/);
  const [first, next] = sample.attempts;
  assert.notEqual(first.id, next.id);
  assert.notEqual(first.itemId, next.itemId);
  assert.equal(sample.reviews[0].completedAttemptId, next.id);
  assert.equal(sample.feedback[0].outcome, 'wrong');
  assert.equal(sample.feedback[1].outcome, 'correct');
});

test('all six documented outcomes can be represented and omission remains unrecorded', () => {
  for (const outcome of ['correct', 'partial', 'wrong', 'blank', 'invalid', 'indeterminate']) {
    const record = structuredClone(sample);
    record.reviews = [];
    record.feedback[0].outcome = outcome;
    if (outcome === 'blank') record.attempts[0].response = null;
    if (outcome === 'invalid' || outcome === 'indeterminate') delete record.feedback[0].basis;
    assert.doesNotThrow(() => checkPassport(record), outcome);
  }
  const omitted = structuredClone(sample);
  omitted.attempts.shift();
  omitted.feedback.shift();
  omitted.reviews = [];
  checkPassport(omitted);
  assert.equal(omitted.items.length, 2);
  assert.equal(omitted.attempts.length, 1);
});

test('reject invalid versions, unknown fields, duplicate IDs, malformed dates and item mismatch', () => {
  for (const [change, message] of [
    [(p) => { p.schemaVersion = 2; }, /2 !== 1/],
    [(p) => { p.ownerEmail = 'synthetic'; }, /unexpected field/],
    [(p) => { p.attempts.push(p.attempts[0]); }, /duplicate/],
    [(p) => { p.attempts[0].at = '2026-02-30T12:00:00Z'; }, /invalid calendar date/],
    [(p) => { p.attempts[0].itemId = 'missing'; }, /unknown attempt item/],
    [(p) => { p.attempts[0].purpose = 'retention'; }, /item purpose mismatch/],
  ]) {
    const record = structuredClone(sample);
    change(record);
    assert.throws(() => checkPassport(record), message);
  }
});

test('reject whitespace responses, incorrect use of blank and scoring without a checked basis', () => {
  for (const [change, message] of [
    [(p) => { p.attempts[0].response = '  '; }, /explicit null/],
    [(p) => { p.feedback[0].outcome = 'blank'; }, /does not match response/],
    [(p) => { p.attempts[0].response = null; }, /does not match response/],
    [(p) => { delete p.feedback[0].basis; }, /missing source basis/],
    [(p) => { p.feedback[0].at = '2026-11-01T11:00:00Z'; }, /before attempt/],
  ]) {
    const record = structuredClone(sample);
    change(record);
    assert.throws(() => checkPassport(record), message);
  }
});

test('correction appends a versioned result and preserves the original attempt and earlier feedback', () => {
  const before = structuredClone(sample);
  before.attempts[0].aid = 'reference';
  before.attempts[0].priorExposure = true;
  const corrected = structuredClone(before);
  assert.equal(hasIndependentConditions(before.attempts[0]), false);
  assert.equal(hasIndependentConditions(before.attempts[1]), true);
  assert.equal(hasIndependentConditions({ ...before.attempts[1], aid: 'hint' }), false);
  const previous = corrected.feedback[0];
  corrected.feedback.push({
    ...previous, id: 'f-correction', revision: 2, supersedesFeedbackId: previous.id,
    at: '2026-11-02T12:00:00Z', outcome: 'partial',
    basis: { ...previous.basis, version: '2', locator: 'Revised rubric / Set-up earns partial credit' },
  });
  checkPassport(corrected);
  assert.deepEqual(corrected.attempts, before.attempts);
  assert.deepEqual(corrected.feedback.slice(0, -1), sample.feedback);
  const result = corrected.feedback.at(-1);
  result.supersedesFeedbackId = 'f-2';
  assert.throws(() => checkPassport(corrected), /on the same attempt/);
  result.supersedesFeedbackId = previous.id;
  result.revision = 3;
  assert.throws(() => checkPassport(corrected), /out of order/);
});

test('unseen retention and transfer accept separate assessment items and check elapsed time', () => {
  const record = assessment();
  checkPassport(record);
  const delayed = record.attempts.find(({ purpose }) => purpose === 'retention');
  delayed.delayMinutes += 1;
  assert.throws(() => checkPassport(record), /inaccurate delay/);
  delete delayed.delayMinutes;
  assert.throws(() => checkPassport(record), /positive delay/);
});

test('seen and aided items invalidate independent use; unknown exposure withholds the score', () => {
  for (const purpose of ['retention', 'transfer']) {
    const record = assessment();
    const attempt = record.attempts.find((candidate) => candidate.purpose === purpose);
    const feedback = record.feedback.find(({ attemptId }) => attemptId === attempt.id);
    attempt.priorExposure = true;
    assert.throws(() => checkPassport(record), /exposed or aided/);
    feedback.outcome = 'invalid';
    checkPassport(record);
    attempt.priorExposure = false;
    attempt.aid = 'hint';
    checkPassport(record);
    feedback.outcome = 'correct';
    assert.throws(() => checkPassport(record), /exposed or aided/);
    attempt.aid = 'none';
    attempt.priorExposure = null;
    assert.throws(() => checkPassport(record), /unknown independent exposure/);
    feedback.outcome = 'indeterminate';
    checkPassport(record);
  }
});

test('a new error reopens review through a new record and matching future item', () => {
  const record = structuredClone(sample);
  record.feedback[1].outcome = 'wrong';
  record.items.push({ ...record.items[1], id: 'unseen-revision' });
  record.reviews.push({
    id: 'review-new-error', triggerFeedbackId: 'f-2', targetItemId: 'unseen-revision',
    scheduledAt: '2026-11-02T12:00:00Z',
  });
  checkPassport(record);
  const before = record.reviews[0];
  assert.deepEqual(before, sample.reviews[0]);
  record.reviews[1].targetItemId = 'MF-2';
  assert.throws(() => checkPassport(record), /different item/);
});

test('the public tree includes no private paths, account identifiers, credential patterns or legacy artifacts', () => {
  const pattern = /(?:libfile_[a-f0-9]+|skill_id=|[A-Z]:[/\\]Users[/\\]|BEGIN (?:RSA |OPENSSH )?PRIVATE KEY|gh[pousr]_[a-z0-9]{20,}|github_pat_[a-z0-9_]{20,}|sk-[a-z0-9_-]{24,})/i;
  for (const file of filesUnder('.')) {
    assert.ok(file === 'LICENSE' || /\.(?:md|json|js)$/.test(file), file);
    if (file === 'test/preview.test.js') continue; // This file declares the inspection expression.
    assert.ok(!pattern.test(read(file)), file);
  }
});
