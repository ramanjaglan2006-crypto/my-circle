const { notFound } = require('../utils/errors');
const { toPrivateUser, toPublicUser } = require('../utils/mappers');

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

function mapRelationshipPair(row) {
  return {
    outgoing: row.outgoing_id
      ? {
          id: row.outgoing_id,
          status: row.outgoing_status,
          createdAt: row.outgoing_created_at,
          updatedAt: row.outgoing_updated_at,
        }
      : null,
    incoming: row.incoming_id
      ? {
          id: row.incoming_id,
          status: row.incoming_status,
          createdAt: row.incoming_created_at,
          updatedAt: row.incoming_updated_at,
        }
      : null,
  };
}

function createUserService(db) {
  async function getProfile(userId) {
    const result = await db.query(
      `SELECT id, email, name, bio, location, privacy_setting, created_at, updated_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [userId]
    );
    const user = toPrivateUser(result.rows[0]);
    if (!user) {
      throw notFound('Profile not found.', 'USER_NOT_FOUND');
    }
    return user;
  }

  async function updateProfile(userId, updates) {
    const fields = [];
    const values = [];
    let index = 1;

    if (updates.name !== undefined) {
      fields.push(`name = $${index++}`);
      values.push(updates.name);
    }
    if (updates.bio !== undefined) {
      fields.push(`bio = $${index++}`);
      values.push(updates.bio);
    }
    if (updates.location !== undefined) {
      fields.push(`location = $${index++}`);
      values.push(updates.location);
    }
    if (updates.privacySetting !== undefined) {
      fields.push(`privacy_setting = $${index++}`);
      values.push(updates.privacySetting);
    }

    fields.push(`updated_at = NOW()`);
    values.push(userId);

    const result = await db.query(
      `UPDATE users
       SET ${fields.join(', ')}
       WHERE id = $${index}
       RETURNING id, email, name, bio, location, privacy_setting, created_at, updated_at`,
      values
    );

    const user = toPrivateUser(result.rows[0]);
    if (!user) {
      throw notFound('User not found.', 'USER_NOT_FOUND');
    }
    return user;
  }

  async function searchUsers(currentUserId, { q = '', limit = 24, offset = 0 }) {
    const trimmed = q.trim();
    const pattern = trimmed ? `%${escapeLikePattern(trimmed)}%` : '';

    const [usersRes, countRes] = await Promise.all([
      db.query(
        `SELECT
           u.id,
           u.name,
           u.bio,
           u.location,
           u.privacy_setting,
           u.created_at,
           out_rel.id AS outgoing_id,
           out_rel.status AS outgoing_status,
           out_rel.created_at AS outgoing_created_at,
           out_rel.updated_at AS outgoing_updated_at,
           in_rel.id AS incoming_id,
           in_rel.status AS incoming_status,
           in_rel.created_at AS incoming_created_at,
           in_rel.updated_at AS incoming_updated_at
         FROM users u
         LEFT JOIN relationships out_rel
           ON out_rel.requester_id = $1 AND out_rel.recipient_id = u.id
         LEFT JOIN relationships in_rel
           ON in_rel.requester_id = u.id AND in_rel.recipient_id = $1
         WHERE u.id <> $1
           AND (
             $2 = ''
             OR u.name ILIKE $3 ESCAPE '\\'
             OR u.bio ILIKE $3 ESCAPE '\\'
             OR u.location ILIKE $3 ESCAPE '\\'
           )
         ORDER BY
           CASE
             WHEN in_rel.status = 'pending' THEN 0
             WHEN in_rel.status = 'active' AND out_rel.id IS NULL THEN 1
             WHEN out_rel.status = 'pending' THEN 2
             WHEN out_rel.status = 'active' THEN 3
             ELSE 4
           END,
           LOWER(u.name) ASC,
           u.created_at DESC
         LIMIT $4 OFFSET $5`,
        [currentUserId, trimmed, pattern, limit, offset]
      ),
      db.query(
        `SELECT COUNT(*)::int AS total
         FROM users u
         WHERE u.id <> $1
           AND (
             $2 = ''
             OR u.name ILIKE $3 ESCAPE '\\'
             OR u.bio ILIKE $3 ESCAPE '\\'
             OR u.location ILIKE $3 ESCAPE '\\'
           )`,
        [currentUserId, trimmed, pattern]
      ),
    ]);

    return {
      users: usersRes.rows.map((row) => ({
        ...toPublicUser(row),
        relationship: mapRelationshipPair(row),
      })),
      total: countRes.rows[0]?.total ?? 0,
      limit,
      offset,
    };
  }

  async function getUserById(currentUserId, targetUserId) {
    const result = await db.query(
      `SELECT
         u.id,
         u.name,
         u.bio,
         u.location,
         u.privacy_setting,
         u.created_at,
         out_rel.id AS outgoing_id,
         out_rel.status AS outgoing_status,
         out_rel.created_at AS outgoing_created_at,
         out_rel.updated_at AS outgoing_updated_at,
         in_rel.id AS incoming_id,
         in_rel.status AS incoming_status,
         in_rel.created_at AS incoming_created_at,
         in_rel.updated_at AS incoming_updated_at
       FROM users u
       LEFT JOIN relationships out_rel
         ON out_rel.requester_id = $1 AND out_rel.recipient_id = u.id
       LEFT JOIN relationships in_rel
         ON in_rel.requester_id = u.id AND in_rel.recipient_id = $1
       WHERE u.id = $2
       LIMIT 1`,
      [currentUserId, targetUserId]
    );

    const row = result.rows[0];
    if (!row) {
      throw notFound('User not found.', 'USER_NOT_FOUND');
    }

    return {
      ...toPublicUser(row),
      relationship: mapRelationshipPair(row),
    };
  }

  return {
    getProfile,
    updateProfile,
    searchUsers,
    getUserById,
  };
}

module.exports = { createUserService };
