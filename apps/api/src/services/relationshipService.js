const { badRequest, conflict, forbidden, notFound } = require('../utils/errors');
const { toPublicUser, toRelationship } = require('../utils/mappers');

function formatDirectedItem(row, direction) {
  const reverse = row.rev_id
    ? {
        id: row.rev_id,
        status: row.rev_status,
        createdAt: row.rev_created_at,
        updatedAt: row.rev_updated_at,
      }
    : null;

  return {
    id: row.rel_id,
    direction,
    status: row.rel_status,
    createdAt: row.rel_created_at,
    updatedAt: row.rel_updated_at,
    user: toPublicUser({
      id: row.user_id,
      name: row.user_name,
      bio: row.user_bio,
      location: row.user_location,
      privacy_setting: row.user_privacy_setting,
      created_at: row.user_created_at,
    }),
    relationship:
      direction === 'outgoing'
        ? {
            outgoing: {
              id: row.rel_id,
              status: row.rel_status,
              createdAt: row.rel_created_at,
              updatedAt: row.rel_updated_at,
            },
            incoming: reverse,
          }
        : {
            outgoing: reverse,
            incoming: {
              id: row.rel_id,
              status: row.rel_status,
              createdAt: row.rel_created_at,
              updatedAt: row.rel_updated_at,
            },
          },
  };
}

function createRelationshipService(db) {
  async function listRelationships(currentUserId) {
    const [outgoingRes, incomingRes] = await Promise.all([
      db.query(
        `SELECT
           r.id AS rel_id,
           r.status AS rel_status,
           r.created_at AS rel_created_at,
           r.updated_at AS rel_updated_at,
           u.id AS user_id,
           u.name AS user_name,
           u.bio AS user_bio,
           u.location AS user_location,
           u.privacy_setting AS user_privacy_setting,
           u.created_at AS user_created_at,
           rev.id AS rev_id,
           rev.status AS rev_status,
           rev.created_at AS rev_created_at,
           rev.updated_at AS rev_updated_at
         FROM relationships r
         JOIN users u ON u.id = r.recipient_id
         LEFT JOIN relationships rev
           ON rev.requester_id = r.recipient_id AND rev.recipient_id = r.requester_id
         WHERE r.requester_id = $1
         ORDER BY r.updated_at DESC, LOWER(u.name) ASC`,
        [currentUserId]
      ),
      db.query(
        `SELECT
           r.id AS rel_id,
           r.status AS rel_status,
           r.created_at AS rel_created_at,
           r.updated_at AS rel_updated_at,
           u.id AS user_id,
           u.name AS user_name,
           u.bio AS user_bio,
           u.location AS user_location,
           u.privacy_setting AS user_privacy_setting,
           u.created_at AS user_created_at,
           rev.id AS rev_id,
           rev.status AS rev_status,
           rev.created_at AS rev_created_at,
           rev.updated_at AS rev_updated_at
         FROM relationships r
         JOIN users u ON u.id = r.requester_id
         LEFT JOIN relationships rev
           ON rev.requester_id = r.recipient_id AND rev.recipient_id = r.requester_id
         WHERE r.recipient_id = $1
         ORDER BY r.updated_at DESC, LOWER(u.name) ASC`,
        [currentUserId]
      ),
    ]);

    const outgoingItems = outgoingRes.rows.map((row) => formatDirectedItem(row, 'outgoing'));
    const incomingItems = incomingRes.rows.map((row) => formatDirectedItem(row, 'incoming'));

    const outgoingActive = outgoingItems.filter((item) => item.status === 'active');
    const outgoingPending = outgoingItems.filter((item) => item.status === 'pending');
    const incomingActive = incomingItems.filter((item) => item.status === 'active');
    const incomingPending = incomingItems.filter((item) => item.status === 'pending');

    return {
      counts: {
        activeOutgoing: outgoingActive.length,
        activeIncoming: incomingActive.length,
        pendingOutgoing: outgoingPending.length,
        pendingIncoming: incomingPending.length,
      },
      outgoingActive,
      incomingActive,
      outgoingPending,
      incomingPending,
    };
  }

  async function createRelationship(currentUserId, targetUserId) {
    if (currentUserId === targetUserId) {
      throw badRequest(
        'You cannot add yourself to your own circle.',
        undefined,
        'SELF_RELATIONSHIP_NOT_ALLOWED'
      );
    }

    return db.withTransaction(async (client) => {
      const targetRes = await client.query(
        `SELECT id, name, privacy_setting
         FROM users
         WHERE id = $1
         FOR SHARE`,
        [targetUserId]
      );

      const targetUser = targetRes.rows[0];
      if (!targetUser) {
        throw notFound('Target user not found.', 'USER_NOT_FOUND');
      }

      const desiredStatus = targetUser.privacy_setting === 'approval' ? 'pending' : 'active';

      const insertRes = await client.query(
        `INSERT INTO relationships (requester_id, recipient_id, status)
         VALUES ($1, $2, $3)
         ON CONFLICT (requester_id, recipient_id) DO NOTHING
         RETURNING id, requester_id, recipient_id, status, created_at, updated_at`,
        [currentUserId, targetUserId, desiredStatus]
      );

      if (insertRes.rows.length === 0) {
        const existingRes = await client.query(
          `SELECT id, status
           FROM relationships
           WHERE requester_id = $1 AND recipient_id = $2
           LIMIT 1`,
          [currentUserId, targetUserId]
        );
        const existing = existingRes.rows[0];
        if (existing?.status === 'pending') {
          throw conflict(
            'A circle request to this user is already pending.',
            'RELATIONSHIP_ALREADY_PENDING'
          );
        }
        throw conflict('This user is already in your circle.', 'RELATIONSHIP_ALREADY_EXISTS');
      }

      const relationship = toRelationship(insertRes.rows[0]);
      const activityAction = desiredStatus === 'pending' ? 'request_sent' : 'added_to_circle';

      await client.query(
        `INSERT INTO activities (actor_id, subject_id, action)
         VALUES ($1, $2, $3)`,
        [currentUserId, targetUserId, activityAction]
      );

      return {
        relationship,
        message:
          desiredStatus === 'pending'
            ? `Circle request sent to ${targetUser.name}.`
            : `${targetUser.name} was added to your circle.`,
      };
    });
  }

  async function acceptRelationship(currentUserId, relationshipId) {
    return db.withTransaction(async (client) => {
      const relRes = await client.query(
        `SELECT r.id, r.requester_id, r.recipient_id, r.status, r.created_at, r.updated_at,
                u.name AS requester_name
         FROM relationships r
         JOIN users u ON u.id = r.requester_id
         WHERE r.id = $1
         FOR UPDATE OF r`,
        [relationshipId]
      );

      const row = relRes.rows[0];
      if (!row) {
        throw notFound('Relationship request not found.', 'RELATIONSHIP_NOT_FOUND');
      }

      if (row.recipient_id !== currentUserId) {
        throw forbidden(
          'Only the intended recipient can accept a pending request.',
          'NOT_RECIPIENT'
        );
      }

      if (row.status !== 'pending') {
        throw conflict('This relationship is already active.', 'ALREADY_ACTIVE');
      }

      const updateRes = await client.query(
        `UPDATE relationships
         SET status = 'active', updated_at = NOW()
         WHERE id = $1
         RETURNING id, requester_id, recipient_id, status, created_at, updated_at`,
        [relationshipId]
      );

      await client.query(
        `INSERT INTO activities (actor_id, subject_id, action)
         VALUES ($1, $2, 'request_accepted')`,
        [currentUserId, row.requester_id]
      );

      return {
        relationship: toRelationship(updateRes.rows[0]),
        message: `Accepted ${row.requester_name}'s request.`,
      };
    });
  }

  async function rejectRelationship(currentUserId, relationshipId) {
    return db.withTransaction(async (client) => {
      const relRes = await client.query(
        `SELECT r.id, r.requester_id, r.recipient_id, r.status, u.name AS requester_name
         FROM relationships r
         JOIN users u ON u.id = r.requester_id
         WHERE r.id = $1
         FOR UPDATE OF r`,
        [relationshipId]
      );

      const row = relRes.rows[0];
      if (!row) {
        throw notFound('Relationship request not found.', 'RELATIONSHIP_NOT_FOUND');
      }

      if (row.recipient_id !== currentUserId) {
        throw forbidden(
          'Only the intended recipient can reject a pending request.',
          'NOT_RECIPIENT'
        );
      }

      if (row.status !== 'pending') {
        throw conflict('Only pending requests can be rejected.', 'NOT_PENDING');
      }

      await client.query(`DELETE FROM relationships WHERE id = $1`, [relationshipId]);

      await client.query(
        `INSERT INTO activities (actor_id, subject_id, action)
         VALUES ($1, $2, 'request_rejected')`,
        [currentUserId, row.requester_id]
      );

      return {
        deletedId: relationshipId,
        message: `Declined ${row.requester_name}'s request.`,
      };
    });
  }

  async function removeOrCancelRelationship(currentUserId, relationshipId) {
    return db.withTransaction(async (client) => {
      const relRes = await client.query(
        `SELECT r.id, r.requester_id, r.recipient_id, r.status,
                req_u.name AS requester_name,
                rec_u.name AS recipient_name
         FROM relationships r
         JOIN users req_u ON req_u.id = r.requester_id
         JOIN users rec_u ON rec_u.id = r.recipient_id
         WHERE r.id = $1
         FOR UPDATE OF r`,
        [relationshipId]
      );

      const row = relRes.rows[0];
      if (!row) {
        throw notFound('Relationship not found.', 'RELATIONSHIP_NOT_FOUND');
      }

      const isRequester = row.requester_id === currentUserId;
      const isRecipient = row.recipient_id === currentUserId;

      if (!isRequester && !isRecipient) {
        throw forbidden(
          'Only a participant can remove or cancel this relationship.',
          'NOT_PARTICIPANT'
        );
      }

      if (row.status === 'pending') {
        if (!isRequester) {
          throw forbidden(
            'Only the sender can cancel a pending request. Use reject to decline an incoming request.',
            'NOT_REQUESTER'
          );
        }

        await client.query(`DELETE FROM relationships WHERE id = $1`, [relationshipId]);
        await client.query(
          `INSERT INTO activities (actor_id, subject_id, action)
           VALUES ($1, $2, 'request_cancelled')`,
          [currentUserId, row.recipient_id]
        );

        return {
          deletedId: relationshipId,
          message: `Cancelled request to ${row.recipient_name}.`,
        };
      }

      await client.query(`DELETE FROM relationships WHERE id = $1`, [relationshipId]);

      const otherUserId = isRequester ? row.recipient_id : row.requester_id;
      const otherUserName = isRequester ? row.recipient_name : row.requester_name;

      await client.query(
        `INSERT INTO activities (actor_id, subject_id, action)
         VALUES ($1, $2, 'removed_from_circle')`,
        [currentUserId, otherUserId]
      );

      return {
        deletedId: relationshipId,
        message: isRequester
          ? `Removed ${otherUserName} from your circle.`
          : `Removed ${otherUserName} from your incoming circle.`,
      };
    });
  }

  async function listActivities(currentUserId, limit = 20) {
    const result = await db.query(
      `SELECT
         a.id,
         a.actor_id,
         a.subject_id,
         a.action,
         a.created_at,
         actor.name AS actor_name,
         subject.name AS subject_name
       FROM activities a
       JOIN users actor ON actor.id = a.actor_id
       JOIN users subject ON subject.id = a.subject_id
       WHERE a.actor_id = $1
          OR (
            a.subject_id = $1
            AND a.action IN ('added_to_circle', 'request_sent', 'request_accepted')
          )
       ORDER BY a.created_at DESC
       LIMIT $2`,
      [currentUserId, limit]
    );

    return result.rows.map((row) => ({
      id: row.id,
      action: row.action,
      role: row.actor_id === currentUserId ? 'actor' : 'subject',
      counterparty: {
        id: row.actor_id === currentUserId ? row.subject_id : row.actor_id,
        name: row.actor_id === currentUserId ? row.subject_name : row.actor_name,
      },
      createdAt: row.created_at,
    }));
  }

  return {
    listRelationships,
    createRelationship,
    acceptRelationship,
    rejectRelationship,
    removeOrCancelRelationship,
    listActivities,
  };
}

module.exports = { createRelationshipService };
