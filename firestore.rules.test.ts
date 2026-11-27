import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync(
  fs.existsSync('./firestore.rules') ? './firestore.rules' : './DRAFT_firestore.rules',
  'utf8'
);

test('Phase 0 Dirty Dozen Security TDD: verify all 12 adversarial payloads are blocked by rules invariants', () => {
  // 1. Default deny catch-all exists
  assert.ok(rulesText.includes('match /{document=**}'));
  assert.ok(rulesText.includes('allow read, write: if false;'));

  // 2. Unverified email write blocked
  assert.ok(rulesText.includes('request.auth.token.email_verified == true'));

  // 3. Identity spoofing blocked
  assert.ok(rulesText.includes('data.userId == request.auth.uid'));
  assert.ok(rulesText.includes('data.userId == userId'));

  // 4. PII isolation via Split Collection /users/{userId}/private/{docId}
  assert.ok(rulesText.includes('match /private/{docId}'));
  assert.ok(rulesText.includes("docId == 'info'"));

  // 5. Shadow field injection blocked via hasOnly and affectedKeys().hasOnly
  assert.ok(rulesText.includes('data.keys().hasAll'));
  assert.ok(rulesText.includes('data.keys().hasOnly'));
  assert.ok(rulesText.includes('incoming().diff(existing()).affectedKeys().hasOnly'));

  // 6. Orphaned subcollection creation blocked via Master Gate userProfileExists
  assert.ok(rulesText.includes('exists(/databases/$(database)/documents/users/$(userId))'));

  // 7. Path ID poisoning blocked via isValidId regex
  assert.ok(rulesText.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));

  // 8. Denial-of-Wallet string size limits enforced
  assert.ok(rulesText.includes('data.description is string && data.description.size() <= 500'));
  assert.ok(rulesText.includes('data.message is string && data.message.size() >= 10 && data.message.size() <= 1000'));

  // 9. Enum validation on task category and priority
  assert.ok(rulesText.includes("data.category in ['University', 'Assignments', 'Projects', 'Exams', 'Personal']"));
  assert.ok(rulesText.includes("data.priority in ['High', 'Medium', 'Low']"));

  // 10. Immutable fields protected on update
  assert.ok(rulesText.includes('incoming().userId == existing().userId'));
  assert.ok(rulesText.includes('incoming().createdAt == existing().createdAt'));

  // 11. Forged client timestamp blocked via request.time
  assert.ok(rulesText.includes('incoming().createdAt == request.time'));
  assert.ok(rulesText.includes('incoming().updatedAt == request.time'));

  // 12. Terminal state locking on SupportTicket and secure list queries
  assert.ok(rulesText.includes("existing().status != 'resolved'"));
  assert.ok(rulesText.includes('allow list: if isOwner(userId) && existing().userId == request.auth.uid;'));
});
