'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/authContext';
import { useRelationshipActions } from '@/lib/useRelationshipActions';
import PersonCard from '@/components/PersonCard';
import RequireAuth from '@/components/RequireAuth';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/StateViews';

export default function MyCirclePage() {
  const { token, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState('outgoing');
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

  const loadCircle = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/relationships', { token });
      setOverview(data);
    } catch (err) {
      setError(err.message || 'Unable to load your circle.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (isAuthenticated) {
      loadCircle();
    }
  }, [isAuthenticated, loadCircle]);

  const { busyKey, handleAdd, handleAccept, handleReject, handleCancel, handleRemove } =
    useRelationshipActions(loadCircle);

  const counts = overview?.counts || {
    activeOutgoing: 0,
    activeIncoming: 0,
    pendingIncoming: 0,
  };

  const outgoingList = overview?.outgoingActive || [];
  const incomingList = overview?.incomingActive || [];
  const visibleList = activeTab === 'outgoing' ? outgoingList : incomingList;

  return (
    <RequireAuth pendingIncomingCount={counts.pendingIncoming}>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Circle</h1>
          <p className="page-subtitle">
            Outgoing and incoming connections are tracked independently. Removing one direction
            never alters the other.
          </p>
        </div>
      </div>

      <div className="tabs-bar" role="tablist" aria-label="Circle direction">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'outgoing'}
          className={`tab-btn ${activeTab === 'outgoing' ? 'tab-btn-active' : ''}`}
          onClick={() => setActiveTab('outgoing')}
        >
          <span>In my circle</span>
          <span>({counts.activeOutgoing})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'incoming'}
          className={`tab-btn ${activeTab === 'incoming' ? 'tab-btn-active' : ''}`}
          onClick={() => setActiveTab('incoming')}
        >
          <span>Added me</span>
          <span>({counts.activeIncoming})</span>
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadCircle} />}

      {loading && !overview ? (
        <LoadingCards count={3} />
      ) : visibleList.length === 0 ? (
        activeTab === 'outgoing' ? (
          <EmptyState
            title="No one in your circle yet"
            description="Discover people and add them to start building your circle."
            actionLabel="Discover people"
            actionHref="/discover"
          />
        ) : (
          <EmptyState
            title="No incoming connections yet"
            description="People who add you to their circle will show up here so you can see them or circle back."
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
              showRemoveIncoming={activeTab === 'incoming'}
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
