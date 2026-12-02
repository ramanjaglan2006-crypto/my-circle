'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/authContext';
import { useRelationshipActions } from '@/lib/useRelationshipActions';
import PersonCard from '@/components/PersonCard';
import RequireAuth from '@/components/RequireAuth';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/StateViews';

export default function DiscoverPage() {
  const { token, isAuthenticated } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [pendingIncomingCount, setPendingIncomingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPeople = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (submittedQuery.trim()) {
        qs.set('q', submittedQuery.trim());
      }
      const [usersData, relData] = await Promise.all([
        apiFetch(`/users?${qs.toString()}`, { token }),
        apiFetch('/relationships', { token }),
      ]);
      setUsers(usersData.users || []);
      setTotal(usersData.total || 0);
      setPendingIncomingCount(relData.counts?.pendingIncoming || 0);
    } catch (err) {
      setError(err.message || 'Unable to load people right now.');
    } finally {
      setLoading(false);
    }
  }, [submittedQuery, token]);

  useEffect(() => {
    if (isAuthenticated) {
      loadPeople();
    }
  }, [isAuthenticated, loadPeople]);

  const { busyKey, handleAdd, handleAccept, handleReject, handleCancel, handleRemove } =
    useRelationshipActions(loadPeople);

  function handleSearchSubmit(event) {
    event.preventDefault();
    setSubmittedQuery(searchInput.trim());
  }

  function handleReset() {
    setSearchInput('');
    setSubmittedQuery('');
  }

  return (
    <RequireAuth pendingIncomingCount={pendingIncomingCount}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Discover people</h1>
          <p className="page-subtitle">
            Search by name, bio, or location to grow your circle.
          </p>
        </div>
      </div>

      <search>
        <form onSubmit={handleSearchSubmit} className="search-bar" role="search">
          <div className="search-input-wrap">
            <label htmlFor="discover-search" className="visually-hidden">
              Search people by name, bio, or location
            </label>
            <input
              id="discover-search"
              name="q"
              type="search"
              enterKeyHint="search"
              autoCorrect="off"
              spellCheck={false}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, bio, or location..."
              className="input"
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          {(searchInput || submittedQuery) && (
            <button type="button" className="btn btn-secondary" onClick={handleReset}>
              Clear
            </button>
          )}
        </form>
      </search>

      {error && <ErrorBanner message={error} onRetry={loadPeople} />}

      {loading ? (
        <LoadingCards count={6} />
      ) : users.length === 0 ? (
        <EmptyState
          title={submittedQuery ? 'No matching people found' : 'No other people yet'}
          description={
            submittedQuery
              ? `No profiles matched "${submittedQuery}". Try a broader name, keyword, or location.`
              : 'When other people register on My Circle, they will appear here.'
          }
          actionLabel={submittedQuery ? 'Show everyone' : undefined}
          onAction={submittedQuery ? handleReset : undefined}
        />
      ) : (
        <>
          <p className="page-subtitle" style={{ marginBottom: '1rem' }} role="status">
            Showing {users.length} of {total} {total === 1 ? 'person' : 'people'}
            {submittedQuery ? ` matching "${submittedQuery}"` : ''}.
          </p>
          <div className="cards-grid">
            {users.map((person) => (
              <PersonCard
                key={person.id}
                person={person}
                relationship={person.relationship}
                busyKey={busyKey}
                onAdd={handleAdd}
                onAccept={handleAccept}
                onReject={handleReject}
                onCancel={handleCancel}
                onRemove={handleRemove}
              />
            ))}
          </div>
        </>
      )}
    </RequireAuth>
  );
}
