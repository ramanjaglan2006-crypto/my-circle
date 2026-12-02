'use client';

import {
  CheckCircleIcon,
  ClockIcon,
  GlobeIcon,
  LockIcon,
  MapPinIcon,
} from '@/components/Icons';
import { getAvatarTone, getInitials, getPersonCardState } from '@/lib/relationshipState';

export default function PersonCard({
  person,
  relationship,
  busyKey = null,
  onAdd,
  onCancel,
  onAccept,
  onReject,
  onRemove,
  showRemoveIncoming = false,
  headingTag = 'h2',
}) {
  const Heading = headingTag;
  const state = getPersonCardState(relationship);
  const toneClass = getAvatarTone(person.id);
  const isPrivacyApproval = person.privacySetting === 'approval';

  const isAdding = busyKey === `add:${person.id}`;
  const isCancelling = state.outgoing && busyKey === `remove:${state.outgoing.id}`;
  const isRemovingOut = state.outgoing && busyKey === `remove:${state.outgoing.id}`;
  const isRemovingIn = state.incoming && busyKey === `remove:${state.incoming.id}`;
  const isAccepting = state.incoming && busyKey === `accept:${state.incoming.id}`;
  const isRejecting = state.incoming && busyKey === `reject:${state.incoming.id}`;

  return (
    <article className="person-card">
      <div className="person-card-top">
        <div className={`avatar ${toneClass}`} aria-hidden="true">
          {getInitials(person.name)}
        </div>
        <div className="person-identity">
          <div className="person-name-row">
            <Heading className="person-name">{person.name}</Heading>
            <span className={`privacy-pill privacy-${person.privacySetting}`}>
              {isPrivacyApproval ? <LockIcon /> : <GlobeIcon />}
              <span>{isPrivacyApproval ? 'Approval' : 'Open'}</span>
            </span>
          </div>
          <p className="person-location">
            <MapPinIcon />
            <span>{person.location ? person.location : 'Location not listed'}</span>
          </p>
        </div>
      </div>

      <p className={`person-bio${person.bio ? '' : ' person-bio-empty'}`}>
        {person.bio || 'No bio added yet.'}
      </p>

      <div className="person-card-footer">
        {state.primaryBadge && (
          <div className={`status-banner status-${state.primaryBadge.tone}`}>
            <span className="status-banner-icon" aria-hidden="true">
              {state.primaryBadge.tone === 'success' && <CheckCircleIcon />}
              {state.primaryBadge.tone === 'pending' && <ClockIcon />}
            </span>
            <span className="status-banner-text">
              <strong>{state.primaryBadge.label}</strong>
              {state.primaryBadge.sublabel && (
                <span className="status-sublabel"> · {state.primaryBadge.sublabel}</span>
              )}
            </span>
          </div>
        )}

        <div className="person-actions">
          {state.canRespondIncoming && (
            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={isAccepting || isRejecting}
                onClick={() => onAccept?.(state.incoming.id, person)}
              >
                {isAccepting ? 'Accepting…' : 'Accept request'}
                <span className="visually-hidden"> from {person.name}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={isAccepting || isRejecting}
                onClick={() => onReject?.(state.incoming.id, person)}
              >
                {isRejecting ? 'Declining…' : 'Decline'}
                <span className="visually-hidden"> request from {person.name}</span>
              </button>
            </div>
          )}

          {state.canCircleBack && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={isAdding}
              onClick={() => onAdd?.(person)}
            >
              {isAdding
                ? isPrivacyApproval
                  ? 'Sending…'
                  : 'Circling back…'
                : 'Circle back'}
              <span className="visually-hidden"> to {person.name}</span>
            </button>
          )}

          {state.canAdd && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={isAdding}
              onClick={() => onAdd?.(person)}
            >
              {isAdding
                ? isPrivacyApproval
                  ? 'Sending request…'
                  : 'Adding…'
                : 'Add to Circle'}
              <span className="visually-hidden"> ({person.name})</span>
            </button>
          )}

          {state.canCancelOutgoing && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={isCancelling}
              onClick={() => onCancel?.(state.outgoing.id, person)}
            >
              {isCancelling ? 'Cancelling…' : 'Cancel request'}
              <span className="visually-hidden"> to {person.name}</span>
            </button>
          )}

          {state.canRemoveOutgoing && !showRemoveIncoming && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={isRemovingOut}
              onClick={() => onRemove?.(state.outgoing.id, person, 'outgoing')}
            >
              {isRemovingOut ? 'Removing…' : 'Remove from Circle'}
              <span className="visually-hidden"> ({person.name})</span>
            </button>
          )}

          {showRemoveIncoming && state.isIncomingActive && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={isRemovingIn}
              onClick={() => onRemove?.(state.incoming.id, person, 'incoming')}
            >
              {isRemovingIn ? 'Removing…' : 'Remove follower'}
              <span className="visually-hidden"> ({person.name})</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
