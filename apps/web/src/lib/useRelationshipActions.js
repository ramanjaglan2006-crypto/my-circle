'use client';

import { useCallback, useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/authContext';
import { useToast } from '@/lib/toastContext';

export function useRelationshipActions(onAfterMutation) {
  const { token } = useAuth();
  const { showSuccess, showError } = useToast();
  const [busyKey, setBusyKey] = useState(null);

  const runMutation = useCallback(
    async (key, fn) => {
      setBusyKey(key);
      try {
        const res = await fn();
        if (res?.message) {
          showSuccess(res.message);
        }
        if (onAfterMutation) {
          await onAfterMutation();
        }
        return res;
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Could not update relationship. Please try again.';
        showError(msg);
        return null;
      } finally {
        setBusyKey(null);
      }
    },
    [onAfterMutation, showError, showSuccess]
  );

  const handleAdd = useCallback(
    (person) =>
      runMutation(`add:${person.id}`, () =>
        apiFetch('/relationships', {
          method: 'POST',
          token,
          body: { targetUserId: person.id },
        })
      ),
    [runMutation, token]
  );

  const handleAccept = useCallback(
    (relationshipId) =>
      runMutation(`accept:${relationshipId}`, () =>
        apiFetch(`/relationships/${relationshipId}/accept`, {
          method: 'POST',
          token,
        })
      ),
    [runMutation, token]
  );

  const handleReject = useCallback(
    (relationshipId) =>
      runMutation(`reject:${relationshipId}`, () =>
        apiFetch(`/relationships/${relationshipId}/reject`, {
          method: 'POST',
          token,
        })
      ),
    [runMutation, token]
  );

  const handleCancel = useCallback(
    (relationshipId) =>
      runMutation(`remove:${relationshipId}`, () =>
        apiFetch(`/relationships/${relationshipId}`, {
          method: 'DELETE',
          token,
        })
      ),
    [runMutation, token]
  );

  const handleRemove = useCallback(
    (relationshipId) =>
      runMutation(`remove:${relationshipId}`, () =>
        apiFetch(`/relationships/${relationshipId}`, {
          method: 'DELETE',
          token,
        })
      ),
    [runMutation, token]
  );

  return {
    busyKey,
    handleAdd,
    handleAccept,
    handleReject,
    handleCancel,
    handleRemove,
  };
}
