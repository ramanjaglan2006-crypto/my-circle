function toPrivateUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    bio: row.bio ?? '',
    location: row.location ?? '',
    privacySetting: row.privacy_setting,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toPublicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    bio: row.bio ?? '',
    location: row.location ?? '',
    privacySetting: row.privacy_setting,
    createdAt: row.created_at,
  };
}

function toRelationship(row) {
  if (!row) return null;
  return {
    id: row.id,
    requesterId: row.requester_id,
    recipientId: row.recipient_id,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

module.exports = {
  toPrivateUser,
  toPublicUser,
  toRelationship,
};
