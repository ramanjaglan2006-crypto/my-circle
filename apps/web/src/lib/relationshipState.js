/**
 * Derives clear UI state and available actions for a person card from the
 * two independent directed relationships between the current user and target.
 */
export function getPersonCardState(relationship) {
  const outgoing = relationship?.outgoing || null;
  const incoming = relationship?.incoming || null;

  const isOutgoingActive = outgoing?.status === 'active';
  const isOutgoingPending = outgoing?.status === 'pending';
  const isIncomingActive = incoming?.status === 'active';
  const isIncomingPending = incoming?.status === 'pending';

  let primaryBadge = null;
  if (isOutgoingActive && isIncomingActive) {
    primaryBadge = { label: 'Already connected', sublabel: 'Mutual circle', tone: 'success' };
  } else if (isOutgoingActive) {
    primaryBadge = { label: 'Already connected', sublabel: 'In your circle', tone: 'success' };
  } else if (isOutgoingPending) {
    primaryBadge = { label: 'Request sent', sublabel: 'Awaiting approval', tone: 'pending' };
  } else if (isIncomingPending) {
    primaryBadge = { label: 'Accept request', sublabel: 'Wants to add you', tone: 'accent' };
  } else if (isIncomingActive) {
    primaryBadge = { label: 'Added you', sublabel: 'Not in your circle yet', tone: 'neutral' };
  }

  return {
    outgoing,
    incoming,
    isOutgoingActive,
    isOutgoingPending,
    isIncomingActive,
    isIncomingPending,
    primaryBadge,
    canAdd: !outgoing && !isIncomingActive,
    canCircleBack: !outgoing && isIncomingActive,
    canCancelOutgoing: isOutgoingPending,
    canRemoveOutgoing: isOutgoingActive,
    canRespondIncoming: isIncomingPending,
  };
}

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_TONES = [
  'avatar-terracotta',
  'avatar-sage',
  'avatar-ochre',
  'avatar-slate',
  'avatar-plum',
];

export function getAvatarTone(id = '') {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const diffSeconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (Number.isNaN(diffSeconds)) return '';

  if (diffSeconds < 45) return 'Just now';
  const diffMinutes = Math.round(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function describeActivity(activity) {
  const name = activity?.counterparty?.name || 'Someone';
  const isActor = activity?.role === 'actor';

  switch (activity?.action) {
    case 'added_to_circle':
      return isActor
        ? `You added ${name} to your circle.`
        : `${name} added you to their circle.`;
    case 'request_sent':
      return isActor
        ? `You sent a circle request to ${name}.`
        : `${name} sent you a circle request.`;
    case 'request_accepted':
      return isActor
        ? `You accepted ${name}'s circle request.`
        : `${name} accepted your circle request.`;
    case 'request_rejected':
      return `You declined ${name}'s circle request.`;
    case 'request_cancelled':
      return `You cancelled your request to ${name}.`;
    case 'removed_from_circle':
      return `You removed a circle connection with ${name}.`;
    default:
      return `Updated circle activity with ${name}.`;
  }
}
