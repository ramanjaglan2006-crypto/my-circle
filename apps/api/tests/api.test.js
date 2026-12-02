process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-at-least-32-characters-long';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const request = require('supertest');
const { PGlite } = require('@electric-sql/pglite');
const { createDb } = require('../src/db/pool');
const { createApp } = require('../src/app');

/**
 * Minimal pg.Pool-compatible adapter backed by PGlite (PostgreSQL in WASM)
 * with connection checkout serialization so concurrent transactions behave
 * like separate pooled connections.
 */
function createPGlitePool(pg) {
  let lockChain = Promise.resolve();

  function acquireLock() {
    let releaseFn;
    const next = new Promise((resolve) => {
      releaseFn = resolve;
    });
    const waitFor = lockChain;
    lockChain = lockChain.then(() => next);
    return waitFor.then(() => releaseFn);
  }

  return {
    async query(text, params = []) {
      const release = await acquireLock();
      try {
        return await pg.query(text, params);
      } finally {
        release();
      }
    },
    async connect() {
      const releaseLock = await acquireLock();
      let released = false;
      return {
        async query(text, params = []) {
          return pg.query(text, params);
        },
        release() {
          if (!released) {
            released = true;
            releaseLock();
          }
        },
      };
    },
    async end() {
      await pg.close();
    },
  };
}

async function setupTestApp(appOptions = {}) {
  const pg = new PGlite();
  const schemaSql = fs.readFileSync(path.join(__dirname, '../src/db/schema.sql'), 'utf8');
  await pg.exec(schemaSql);

  const db = createDb(createPGlitePool(pg));
  const app = createApp({ db, ...appOptions });
  return { app, db, pg };
}

async function registerUser(app, payload) {
  const res = await request(app).post('/api/auth/register').send(payload);
  assert.equal(res.status, 201, `Expected 201 for ${payload.email}, got ${res.status}: ${JSON.stringify(res.body)}`);
  return res.body;
}

test('health endpoints report live and database connected', async () => {
  const { app, db } = await setupTestApp();
  try {
    const liveRes = await request(app).get('/api/health/live');
    assert.equal(liveRes.status, 200);
    assert.equal(liveRes.body.status, 'ok');

    const healthRes = await request(app).get('/api/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.body.database, 'connected');
  } finally {
    await db.close();
  }
});

test('auth registration, duplicate email protection, login, and private route protection', async () => {
  const { app, db } = await setupTestApp();
  try {
    const unauth = await request(app).get('/api/profile');
    assert.equal(unauth.status, 401);
    assert.equal(unauth.body.error.code, 'UNAUTHORIZED');

    const reg = await registerUser(app, {
      name: 'Alice Rivera',
      email: 'Alice@Example.com',
      password: 'Password123!',
      bio: 'Product designer in Portland',
      location: 'Portland, OR',
      privacySetting: 'open',
    });

    assert.ok(reg.token);
    assert.equal(reg.user.email, 'alice@example.com');
    assert.equal(reg.user.password_hash, undefined);
    assert.equal(reg.user.passwordHash, undefined);

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: 'ALICE@example.com',
      password: 'Password123!',
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'EMAIL_ALREADY_EXISTS');

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword!',
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!',
    });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.body.token);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${goodLogin.body.token}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.name, 'Alice Rivera');

    const badTokenRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    assert.equal(badTokenRes.status, 401);
  } finally {
    await db.close();
  }
});

test('directed relationships, circle back, privacy rules, permissions, and concurrency', async () => {
  const { app, db } = await setupTestApp();
  try {
    const alice = await registerUser(app, {
      name: 'Alice Chen',
      email: 'alice@example.com',
      password: 'Password123!',
      bio: 'Systems engineer',
      location: 'Seattle',
      privacySetting: 'open',
    });

    const bob = await registerUser(app, {
      name: 'Bob Patel',
      email: 'bob@example.com',
      password: 'Password123!',
      bio: 'Community organizer',
      location: 'Austin',
      privacySetting: 'approval',
    });

    const carol = await registerUser(app, {
      name: 'Carol Diaz',
      email: 'carol@example.com',
      password: 'Password123!',
      bio: 'Illustrator',
      location: 'Chicago',
      privacySetting: 'open',
    });

    // Cannot add self
    const selfRes = await request(app)
      .post('/api/relationships')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ targetUserId: alice.user.id });
    assert.equal(selfRes.status, 400);
    assert.equal(selfRes.body.error.code, 'SELF_RELATIONSHIP_NOT_ALLOWED');

    // Alice adds Carol (open) -> active immediately, directional only
    const aliceAddsCarol = await request(app)
      .post('/api/relationships')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ targetUserId: carol.user.id });
    assert.equal(aliceAddsCarol.status, 201);
    assert.equal(aliceAddsCarol.body.relationship.status, 'active');

    const aliceRels1 = await request(app)
      .get('/api/relationships')
      .set('Authorization', `Bearer ${alice.token}`);
    assert.equal(aliceRels1.body.counts.activeOutgoing, 1);
    assert.equal(aliceRels1.body.counts.activeIncoming, 0);

    const carolRels1 = await request(app)
      .get('/api/relationships')
      .set('Authorization', `Bearer ${carol.token}`);
    assert.equal(carolRels1.body.counts.activeOutgoing, 0);
    assert.equal(carolRels1.body.counts.activeIncoming, 1);

    // Carol circles back to Alice (open) -> separate relationship in opposite direction
    const carolCirclesBack = await request(app)
      .post('/api/relationships')
      .set('Authorization', `Bearer ${carol.token}`)
      .send({ targetUserId: alice.user.id });
    assert.equal(carolCirclesBack.status, 201);
    assert.equal(carolCirclesBack.body.relationship.status, 'active');

    // Removing Alice -> Carol leaves Carol -> Alice intact
    const removeAliceToCarol = await request(app)
      .delete(`/api/relationships/${aliceAddsCarol.body.relationship.id}`)
      .set('Authorization', `Bearer ${alice.token}`);
    assert.equal(removeAliceToCarol.status, 200);

    const carolRels2 = await request(app)
      .get('/api/relationships')
      .set('Authorization', `Bearer ${carol.token}`);
    assert.equal(carolRels2.body.counts.activeOutgoing, 1);
    assert.equal(carolRels2.body.counts.activeIncoming, 0);

    // Simultaneous duplicate requests from Alice to Bob (approval) -> only 1 pending created
    const [race1, race2] = await Promise.all([
      request(app)
        .post('/api/relationships')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ targetUserId: bob.user.id }),
      request(app)
        .post('/api/relationships')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ targetUserId: bob.user.id }),
    ]);

    const statuses = [race1.status, race2.status].sort();
    assert.deepEqual(statuses, [201, 409]);

    const createdPendingId =
      race1.status === 201 ? race1.body.relationship.id : race2.body.relationship.id;

    // Pending requests do NOT count as active relationships
    const bobRelsPending = await request(app)
      .get('/api/relationships')
      .set('Authorization', `Bearer ${bob.token}`);
    assert.equal(bobRelsPending.body.counts.activeIncoming, 0);
    assert.equal(bobRelsPending.body.counts.pendingIncoming, 1);

    // Alice (requester) cannot accept or reject her own pending request
    const aliceAcceptOwn = await request(app)
      .post(`/api/relationships/${createdPendingId}/accept`)
      .set('Authorization', `Bearer ${alice.token}`);
    assert.equal(aliceAcceptOwn.status, 403);

    // Carol (outsider) cannot accept, reject, or cancel
    const carolAccept = await request(app)
      .post(`/api/relationships/${createdPendingId}/accept`)
      .set('Authorization', `Bearer ${carol.token}`);
    assert.equal(carolAccept.status, 403);

    const carolDelete = await request(app)
      .delete(`/api/relationships/${createdPendingId}`)
      .set('Authorization', `Bearer ${carol.token}`);
    assert.equal(carolDelete.status, 403);

    // Bob (recipient) cannot DELETE pending (must reject), Alice (requester) can cancel
    const bobDeletePending = await request(app)
      .delete(`/api/relationships/${createdPendingId}`)
      .set('Authorization', `Bearer ${bob.token}`);
    assert.equal(bobDeletePending.status, 403);

    // Bob changes privacy to 'open' -> existing pending request from Alice stays pending!
    const bobPrivacyRes = await request(app)
      .patch('/api/profile')
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ privacySetting: 'open' });
    assert.equal(bobPrivacyRes.status, 200);
    assert.equal(bobPrivacyRes.body.user.privacySetting, 'open');

    const bobRelsAfterPrivacy = await request(app)
      .get('/api/relationships')
      .set('Authorization', `Bearer ${bob.token}`);
    assert.equal(bobRelsAfterPrivacy.body.counts.pendingIncoming, 1);
    assert.equal(bobRelsAfterPrivacy.body.counts.activeIncoming, 0);

    // Bob accepts Alice's pending request -> becomes active (directional only)
    const bobAccepts = await request(app)
      .post(`/api/relationships/${createdPendingId}/accept`)
      .set('Authorization', `Bearer ${bob.token}`);
    assert.equal(bobAccepts.status, 200);
    assert.equal(bobAccepts.body.relationship.status, 'active');

    const bobRelsAccepted = await request(app)
      .get('/api/relationships')
      .set('Authorization', `Bearer ${bob.token}`);
    assert.equal(bobRelsAccepted.body.counts.activeIncoming, 1);
    assert.equal(bobRelsAccepted.body.counts.activeOutgoing, 0);
    assert.equal(bobRelsAccepted.body.counts.pendingIncoming, 0);

    // Search users by name, bio, location
    const searchRes = await request(app)
      .get('/api/users?q=Austin')
      .set('Authorization', `Bearer ${alice.token}`);
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.users.length, 1);
    assert.equal(searchRes.body.users[0].name, 'Bob Patel');
    assert.equal(searchRes.body.users[0].relationship.outgoing.status, 'active');

    // Activity history includes recent events
    const actRes = await request(app)
      .get('/api/activities')
      .set('Authorization', `Bearer ${alice.token}`);
    assert.equal(actRes.status, 200);
    assert.ok(actRes.body.activities.length >= 3);
  } finally {
    await db.close();
  }
});

test('cancel pending, reject incoming, search wildcard escaping, and open->approval preservation', async () => {
  const { app, db } = await setupTestApp();
  try {
    const maya = await registerUser(app, {
      name: 'Maya Lin',
      email: 'maya@example.com',
      password: 'Password123!',
      bio: 'Architect',
      location: 'Boston',
      privacySetting: 'approval',
    });

    const liam = await registerUser(app, {
      name: 'Liam OConnor',
      email: 'liam@example.com',
      password: 'Password123!',
      bio: '100% remote mentor',
      location: 'Dublin',
      privacySetting: 'open',
    });

    // Maya adds Liam (open) -> active
    const mToL = await request(app)
      .post('/api/relationships')
      .set('Authorization', `Bearer ${maya.token}`)
      .send({ targetUserId: liam.user.id });
    assert.equal(mToL.status, 201);
    assert.equal(mToL.body.relationship.status, 'active');

    // Liam switches privacy to 'approval' -> existing active relationship stays active
    const liamPatch = await request(app)
      .patch('/api/profile')
      .set('Authorization', `Bearer ${liam.token}`)
      .send({ privacySetting: 'approval' });
    assert.equal(liamPatch.status, 200);

    const mayaRels = await request(app)
      .get('/api/relationships')
      .set('Authorization', `Bearer ${maya.token}`);
    assert.equal(mayaRels.body.counts.activeOutgoing, 1);

    // Liam sends request to Maya (approval) -> pending, then cancels it
    const lToM1 = await request(app)
      .post('/api/relationships')
      .set('Authorization', `Bearer ${liam.token}`)
      .send({ targetUserId: maya.user.id });
    assert.equal(lToM1.status, 201);
    assert.equal(lToM1.body.relationship.status, 'pending');

    const cancelRes = await request(app)
      .delete(`/api/relationships/${lToM1.body.relationship.id}`)
      .set('Authorization', `Bearer ${liam.token}`);
    assert.equal(cancelRes.status, 200);

    // Liam sends request again -> Maya rejects it (Maya->Liam active remains untouched!)
    const lToM2 = await request(app)
      .post('/api/relationships')
      .set('Authorization', `Bearer ${liam.token}`)
      .send({ targetUserId: maya.user.id });
    assert.equal(lToM2.status, 201);

    const rejectRes = await request(app)
      .post(`/api/relationships/${lToM2.body.relationship.id}/reject`)
      .set('Authorization', `Bearer ${maya.token}`);
    assert.equal(rejectRes.status, 200);

    const mayaRelsAfterReject = await request(app)
      .get('/api/relationships')
      .set('Authorization', `Bearer ${maya.token}`);
    assert.equal(mayaRelsAfterReject.body.counts.activeOutgoing, 1);
    assert.equal(mayaRelsAfterReject.body.counts.pendingIncoming, 0);

    // Rejection is private to Maya (not exposed to Liam in activity feed)
    const liamActs = await request(app)
      .get('/api/activities')
      .set('Authorization', `Bearer ${liam.token}`);
    assert.equal(
      liamActs.body.activities.some((a) => a.action === 'request_rejected'),
      false
    );

    // Literal '%' in search query matches only Liam's bio ("100% remote mentor"), not Maya
    const wildcardSearch = await request(app)
      .get('/api/users?q=%25')
      .set('Authorization', `Bearer ${maya.token}`);
    assert.equal(wildcardSearch.status, 200);
    assert.equal(wildcardSearch.body.users.length, 1);
    assert.equal(wildcardSearch.body.users[0].name, 'Liam OConnor');
  } finally {
    await db.close();
  }
});

test('auth rate limiter enforces 429 on excessive attempts', async () => {
  const { app, db } = await setupTestApp({
    authLimiterOptions: {
      forceInTest: true,
      windowMs: 60000,
      max: 3,
    },
  });

  try {
    for (let i = 0; i < 3; i += 1) {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'Password123!',
      });
      assert.equal(res.status, 401);
    }

    const blocked = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!',
    });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error.code, 'RATE_LIMITED');
  } finally {
    await db.close();
  }
});
