'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/authContext';
import { useRelationshipActions } from '@/lib/useRelationshipActions';
import PersonCard from '@/components/PersonCard';
import RequireAuth from '@/components/RequireAuth';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/StateViews';

export default function RequestsPage() {
  const { token, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState('incoming');
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (tab === 'incoming' || tab === 'outgoing') {
      setActiveTab(tab);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/relationships', { token });
      setOverview(data);
    } catch (err) {
      setError(err.message || 'Unable to load requests.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (isAuthenticated) {
      loadRequests();
    }
  }, [isAuthenticated, loadRequests]);

  const { busyKey, handleAdd, handleAccept, handleReject, handleCancel, handleRemove } =
    useRelationshipActions(loadRequests);

  const counts = overview?.counts || {
    pendingIncoming: 0,
    pendingOutgoing: 0,
  };

  const incomingPending = overview?.incomingPending || [];
  const outgoingPending = overview?.outgoingPending || [];
  const visibleList = activeTab === 'incoming' ? incomingPending : outgoingPending;

  return (
    <RequireAuth pendingIncomingCount={counts.pendingIncoming}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Circle requests</h1>
          <p className="page-subtitle">
            Pending requests do not count as active relationships until accepted.
          </p>
        </div>
      </div>

      <div className="tabs-bar" role="tablist" aria-label="Request direction">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'incoming'}
          className={`tab-btn ${activeTab === 'incoming' ? 'tab-btn-active' : ''}`}
          onClick={() => setActiveTab('incoming')}
        >
          <span>Incoming</span>
          <span>({counts.pendingIncoming})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'outgoing'}
          className={`tab-btn ${activeTab === 'outgoing' ? 'tab-btn-active' : ''}`}
          onClick={() => setActiveTab('outgoing')}
        >
          <span>Outgoing</span>
          <span>({counts.pendingOutgoing})</span>
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadRequests} />}

      {loading && !overview ? (
        <LoadingCards count={3} />
      ) : visibleList.length === 0 ? (
        activeTab === 'incoming' ? (
          <EmptyState
            title="No incoming requests"
            description="You have no pending circle requests waiting for your decision."
            actionLabel="Discover people"
            actionHref="/discover"
          />
        ) : (
          <EmptyState
            title="No outgoing requests"
            description="When you add someone whose privacy is set to Approval required, your pending request appears here."
            actionLabel="Discover people"
            actionHref="/discover"
          />
        )
      ) : (
        <div className="cards-grid">
          {visibleList.map((item) => (
            <PersonCard
              key={item.id}
              person={item.user}
              relationship={item.relationship}
              busyKey={busyKey}
              onAdd={handleAdd}
              onAccept={handleAccept}
              onReject={handleReject}
              onCancel={handleCancel}
              onRemove={handleRemove}
            />
          ))}
        </div>
      )}
    </RequireAuth>
  );
}
