const assert = require('node:assert/strict');

const purposes = ['practice', 'retention', 'transfer'];
const aids = ['none', 'hint', 'reference'];
const scored = ['correct', 'partial', 'wrong', 'blank'];
const outcomes = [...scored, 'invalid', 'indeterminate'];
const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;
const allows = (object, key) => Object.hasOwn(object, key);

function checkFields(record, required, optional = []) {
  assert.ok(record && typeof record === 'object' && !Array.isArray(record));
  for (const field of required) assert.ok(allows(record, field), 'missing ' + field);
  for (const field of Object.keys(record)) {
    assert.ok(required.includes(field) || optional.includes(field), 'unexpected field ' + field);
  }
}

function textFields(record, fields) {
  for (const field of fields) assert.ok(nonEmpty(record[field]), 'invalid ' + field);
}

function index(records) {
  assert.ok(Array.isArray(records));
  const indexed = new Map();
  for (const record of records) {
    assert.ok(record && nonEmpty(record.id), 'invalid ID');
    assert.ok(!indexed.has(record.id), 'duplicate ' + record.id);
    indexed.set(record.id, record);
  }
  return indexed;
}

function utc(value) {
  assert.ok(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value), 'UTC timestamp');
  const time = Date.parse(value);
  assert.ok(Number.isFinite(time), 'invalid date');
  assert.equal(new Date(time).toISOString(), value.includes('.') ? value : value.replace('Z', '.000Z'), 'invalid calendar date');
  return time;
}

function source(value) {
  assert.ok(value, 'missing source basis');
  const fields = ['id', 'version', 'locator'];
  checkFields(value, fields);
  textFields(value, fields);
}

// Checks synthetic examples against the documented contract. This is not an importer.
function checkPassport(record) {
  checkFields(record, ['schemaVersion', 'locale', 'items', 'activities', 'attempts', 'feedback', 'reviews']);
  assert.equal(record.schemaVersion, 1);
  assert.ok(['en', 'pt-BR'].includes(record.locale));
  const items = index(record.items);
  const attempts = index(record.attempts);
  const feedback = index(record.feedback);
  index(record.activities);
  index(record.reviews);

  for (const item of items.values()) {
    checkFields(item, ['id', 'version', 'objectiveId', 'purpose', 'source']);
    textFields(item, ['version', 'objectiveId']);
    assert.ok(purposes.includes(item.purpose));
    source(item.source);
  }

  const objectives = new Set(record.items.map((item) => item.objectiveId));
  for (const activity of record.activities) {
    checkFields(activity, ['id', 'at', 'objectiveId', 'kind']);
    assert.ok(objectives.has(activity.objectiveId), 'activity objective');
    assert.ok(['study', 'review'].includes(activity.kind));
    utc(activity.at);
  }

  for (const attempt of attempts.values()) {
    checkFields(attempt, ['id', 'itemId', 'at', 'purpose', 'response', 'aid', 'priorExposure'], ['delayMinutes', 'baselineAttemptId']);
    const item = items.get(attempt.itemId);
    assert.ok(item, 'unknown attempt item');
    assert.equal(attempt.purpose, item.purpose, 'item purpose mismatch');
    assert.ok(attempt.response === null || nonEmpty(attempt.response), 'blank must be explicit null');
    assert.ok(aids.includes(attempt.aid), 'unknown aid');
    assert.ok([true, false, null].includes(attempt.priorExposure), 'invalid exposure');
    const time = utc(attempt.at);

    if (attempt.purpose === 'practice') {
      assert.ok(!allows(attempt, 'baselineAttemptId') && !allows(attempt, 'delayMinutes'), 'unexpected practice baseline');
      continue;
    }
    const baseline = attempts.get(attempt.baselineAttemptId);
    assert.ok(baseline && baseline.purpose === 'practice' && baseline.itemId !== attempt.itemId, 'different practice baseline required');
    assert.equal(items.get(baseline.itemId)?.objectiveId, item.objectiveId, 'baseline objective mismatch');
    const elapsed = Math.floor((time - utc(baseline.at)) / 60_000);
    assert.ok(time >= utc(baseline.at), 'assessment predates baseline');
    if (attempt.purpose === 'retention') assert.ok(elapsed > 0 && allows(attempt, 'delayMinutes'), 'retention requires a positive delay');
    if (allows(attempt, 'delayMinutes')) assert.equal(attempt.delayMinutes, elapsed, 'inaccurate delay');
  }

  const latest = new Map();
  for (const result of feedback.values()) {
    checkFields(result, ['id', 'attemptId', 'at', 'revision', 'outcome', 'action'], ['basis', 'supersedesFeedbackId']);
    textFields(result, ['action']);
    assert.ok(outcomes.includes(result.outcome), 'unknown outcome');
    const attempt = attempts.get(result.attemptId);
    assert.ok(attempt, 'unknown feedback attempt');
    const time = utc(result.at);
    assert.ok(time >= utc(attempt.at), 'feedback before attempt');
    if (allows(result, 'basis') || scored.includes(result.outcome)) source(result.basis);
    if (scored.includes(result.outcome)) {
      assert.equal(attempt.response === null, result.outcome === 'blank', 'outcome does not match response');
    }
    if (attempt.purpose !== 'practice') {
      if (attempt.aid !== 'none' || attempt.priorExposure === true) {
        assert.equal(result.outcome, 'invalid', 'exposed or aided independent assessment');
      } else if (attempt.priorExposure === null) {
        assert.ok(['indeterminate', 'invalid'].includes(result.outcome), 'unknown independent exposure');
      }
    }

    const previous = latest.get(attempt.id);
    assert.equal(result.revision, (previous?.revision ?? 0) + 1, 'feedback revision out of order');
    if (previous) {
      assert.equal(result.supersedesFeedbackId, previous.id, 'feedback must supersede the prior result on the same attempt');
      assert.ok(time >= utc(previous.at), 'correction predates earlier feedback');
    } else {
      assert.ok(!allows(result, 'supersedesFeedbackId'), 'first revision supersedes a result');
    }
    latest.set(attempt.id, result);
  }

  for (const review of record.reviews) {
    checkFields(review, ['id', 'triggerFeedbackId', 'targetItemId', 'scheduledAt'], ['completedAttemptId']);
    const trigger = feedback.get(review.triggerFeedbackId);
    assert.ok(trigger && ['wrong', 'partial'].includes(trigger.outcome), 'review trigger must identify an error');
    const earlier = attempts.get(trigger.attemptId);
    const target = items.get(review.targetItemId);
    assert.ok(target && target.id !== earlier.itemId, 'review requires a different item');
    assert.equal(target.objectiveId, items.get(earlier.itemId).objectiveId, 'review objective mismatch');
    const scheduled = utc(review.scheduledAt);
    assert.ok(scheduled >= utc(trigger.at), 'review scheduled before feedback');
    if (allows(review, 'completedAttemptId')) {
      const newAttempt = attempts.get(review.completedAttemptId);
      assert.ok(newAttempt && newAttempt.itemId === target.id && utc(newAttempt.at) >= scheduled, 'invalid review completion');
    }
  }
}

function hasIndependentConditions(attempt) {
  return attempt.aid === 'none' && attempt.priorExposure === false;
}

module.exports = { checkPassport, hasIndependentConditions };
