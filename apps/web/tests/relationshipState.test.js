import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeActivity,
  getInitials,
  getPersonCardState,
} from '../src/lib/relationshipState.js';

test('getPersonCardState derives exact person-card labels and action flags', () => {
  // No relationship -> Add to Circle
  const none = getPersonCardState({ outgoing: null, incoming: null });
  assert.equal(none.primaryBadge, null);
  assert.equal(none.canAdd, true);
  assert.equal(none.canCircleBack, false);

  // Incoming active only -> Circle back
  const incomingOnly = getPersonCardState({
    outgoing: null,
    incoming: { id: 'r1', status: 'active' },
  });
  assert.equal(incomingOnly.primaryBadge.label, 'Added you');
  assert.equal(incomingOnly.canCircleBack, true);
  assert.equal(incomingOnly.canAdd, false);

  // Outgoing pending -> Request sent
  const outgoingPending = getPersonCardState({
    outgoing: { id: 'r2', status: 'pending' },
    incoming: null,
  });
  assert.equal(outgoingPending.primaryBadge.label, 'Request sent');
  assert.equal(outgoingPending.canCancelOutgoing, true);
  assert.equal(outgoingPending.canAdd, false);

  // Incoming pending -> Accept request
  const incomingPending = getPersonCardState({
    outgoing: null,
    incoming: { id: 'r3', status: 'pending' },
  });
  assert.equal(incomingPending.primaryBadge.label, 'Accept request');
  assert.equal(incomingPending.canRespondIncoming, true);
  assert.equal(incomingPending.canAdd, true);

  // Outgoing active -> Already connected (mutual vs one-way)
  const oneWay = getPersonCardState({
    outgoing: { id: 'r4', status: 'active' },
    incoming: null,
  });
  assert.equal(oneWay.primaryBadge.label, 'Already connected');
  assert.equal(oneWay.primaryBadge.sublabel, 'In your circle');
  assert.equal(oneWay.canRemoveOutgoing, true);

  const mutual = getPersonCardState({
    outgoing: { id: 'r4', status: 'active' },
    incoming: { id: 'r5', status: 'active' },
  });
  assert.equal(mutual.primaryBadge.label, 'Already connected');
  assert.equal(mutual.primaryBadge.sublabel, 'Mutual circle');
});

test('getInitials and describeActivity format text cleanly', () => {
  assert.equal(getInitials('Maya Lin'), 'ML');
  assert.equal(getInitials('Cher'), 'CH');
  assert.equal(
    describeActivity({ action: 'added_to_circle', role: 'actor', counterparty: { name: 'Liam' } }),
    'You added Liam to your circle.'
  );
  assert.equal(
    describeActivity({ action: 'request_accepted', role: 'subject', counterparty: { name: 'Maya' } }),
    'Maya accepted your circle request.'
  );
});
