'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/authContext';
import { describeActivity, formatRelativeTime } from '@/lib/relationshipState';
import { useRelationshipActions } from '@/lib/useRelationshipActions';
import AppShell from '@/components/AppShell';
import PersonCard from '@/components/PersonCard';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/StateViews';
import { GlobeIcon, LockIcon } from '@/components/Icons';

function LandingView() {
  return (
    <AppShell>
      <section className="hero-card card">
        <div>
          <span className="hero-eyebrow">Intentional networking</span>
          <h1 className="hero-title">Build a circle on your own terms.</h1>
          <p className="hero-copy">
            My Circle keeps connections directional and transparent. Add people you want to follow,
            circle back when someone adds you, and choose whether new people join immediately or ask
            for approval first.
          </p>
          <div className="hero-actions">
            <Link href="/register" className="btn btn-primary">
              Create your account
            </Link>
            <Link href="/login" className="btn btn-secondary">
              Sign in
            </Link>
          </div>
        </div>

        <ul className="hero-highlights">
          <li>
            <strong>Directional by design</strong>
            <span>
              Adding someone adds them to your circle without forcing a reciprocal connection.
            </span>
          </li>
          <li>
            <strong>Clear privacy modes</strong>
            <span>
              Choose Open for instant additions, or Approval required to review every incoming
              request.
            </span>
          </li>
          <li>
            <strong>Transparent activity</strong>
            <span>
              Keep track of incoming requests, outgoing requests, and recent circle updates in one
              calm place.
            </span>
          </li>
        </ul>
      </section>
    </AppShell>
  );
}

export default function HomePage() {
  const { user, token, loading: authLoading, isAuthenticated } = useAuth();
  const [overview, setOverview] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);
    setError('');
    try {
      const [relData, actData] = await Promise.all([
        apiFetch('/relationships', { token }),
        apiFetch('/activities?limit=15', { token }),
      ]);
      setOverview(relData);
      setActivities(actData.activities || []);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard right now.');
    } finally {
      setLoadingData(false);
    }
  }, [token]);

  useEffect(() => {
    if (isAuthenticated) {
      loadDashboard();
    }
  }, [isAuthenticated, loadDashboard]);

  const { busyKey, handleAdd, handleAccept, handleReject, handleCancel, handleRemove } =
    useRelationshipActions(loadDashboard);

  if (authLoading) {
    return (
      <AppShell>
        <div className="page-header">
          <h1 className="page-title">Loading My Circle…</h1>
        </div>
        <LoadingCards count={3} />
      </AppShell>
    );
  }

  if (!isAuthenticated) {
    return <LandingView />;
  }

  const counts = overview?.counts || {
    activeOutgoing: 0,
    activeIncoming: 0,
    pendingIncoming: 0,
    pendingOutgoing: 0,
  };

  const pendingIncoming = overview?.incomingPending || [];

  return (
    <AppShell pendingIncomingCount={counts.pendingIncoming}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hello, {user.name}</h1>
          <p className="page-subtitle">
            Privacy mode:{' '}
            <span className={`privacy-pill privacy-${user.privacySetting}`}>
              {user.privacySetting === 'approval' ? <LockIcon /> : <GlobeIcon />}
              <span>
                {user.privacySetting === 'approval' ? 'Approval required' : 'Open circle'}
              </span>
            </span>
          </p>
        </div>
        <div className="hero-actions">
          <Link href="/discover" className="btn btn-primary">
            Discover people
          </Link>
          <Link href="/profile" className="btn btn-secondary">
            Edit profile
          </Link>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

      <section aria-label="Circle summary" className="stats-grid">
        <Link href="/circle?tab=outgoing" className="card stat-card">
          <span className="stat-label">In my circle</span>
          <span className="stat-value">{loadingData && !overview ? '–' : counts.activeOutgoing}</span>
          <span className="stat-hint">Active outgoing</span>
        </Link>

        <Link href="/circle?tab=incoming" className="card stat-card">
          <span className="stat-label">Added me</span>
          <span className="stat-value">{loadingData && !overview ? '–' : counts.activeIncoming}</span>
          <span className="stat-hint">Active incoming</span>
        </Link>

        <Link href="/requests?tab=incoming" className="card stat-card">
          <span className="stat-label">Incoming requests</span>
          <span className="stat-value">{loadingData && !overview ? '–' : counts.pendingIncoming}</span>
          <span className="stat-hint">Awaiting your reply</span>
        </Link>

        <Link href="/requests?tab=outgoing" className="card stat-card">
          <span className="stat-label">Sent requests</span>
          <span className="stat-value">{loadingData && !overview ? '–' : counts.pendingOutgoing}</span>
          <span className="stat-hint">Pending approval</span>
        </Link>
      </section>

      {loadingData && !overview ? (
        <LoadingCards count={3} />
      ) : (
        <div className="dashboard-columns">
          <section className="card panel" aria-labelledby="pending-heading">
            <div className="section-heading-row">
              <h2 id="pending-heading" className="section-title">
                Incoming requests
              </h2>
              <Link href="/requests" className="btn btn-ghost btn-sm">
                Manage all
              </Link>
            </div>

            {pendingIncoming.length === 0 ? (
              <EmptyState
                title="No incoming requests"
                description="When someone asks to add you while your privacy is set to Approval required, their request will appear here."
                actionLabel="Browse people"
                actionHref="/discover"
              />
            ) : (
              <div className="stack-form">
                {pendingIncoming.slice(0, 3).map((item) => (
                  <PersonCard
                    key={item.id}
                    person={item.user}
                    relationship={item.relationship}
                    busyKey={busyKey}
                    headingTag="h3"
                    onAdd={handleAdd}
                    onAccept={handleAccept}
                    onReject={handleReject}
                    onCancel={handleCancel}
                    onRemove={handleRemove}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="card panel" aria-labelledby="activity-heading">
            <div className="section-heading-row">
              <h2 id="activity-heading" className="section-title">
                Recent activity
              </h2>
            </div>

            {activities.length === 0 ? (
              <EmptyState
                title="No activity yet"
                description="Actions like adding people, sending requests, or accepting connections will appear here."
                actionLabel="Discover people"
                actionHref="/discover"
              />
            ) : (
              <ul className="activity-list">
                {activities.map((activity) => (
                  <li key={activity.id} className="activity-item">
                    <p className="activity-text">{describeActivity(activity)}</p>
                    <time className="activity-time" dateTime={activity.createdAt}>
                      {formatRelativeTime(activity.createdAt)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
