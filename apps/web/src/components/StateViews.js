import Link from 'next/link';
import { AlertCircleIcon } from '@/components/Icons';

export function LoadingCards({ count = 3 }) {
  return (
    <div className="cards-grid" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="card skeleton-card">
          <div className="skeleton-row">
            <div className="skeleton-avatar" />
            <div className="skeleton-lines">
              <div className="skeleton-line skeleton-line-lg" />
              <div className="skeleton-line skeleton-line-sm" />
            </div>
          </div>
          <div className="skeleton-line" />
          <div className="skeleton-line skeleton-line-md" />
        </div>
      ))}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  return (
    <div className="alert-banner alert-banner-error" role="alert">
      <div className="alert-banner-body">
        <span className="alert-banner-icon" aria-hidden="true">
          <AlertCircleIcon />
        </span>
        <div>
          <p className="alert-banner-title">Something went wrong</p>
          <p className="alert-banner-text">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, actionHref, onAction }) {
  return (
    <div className="empty-state">
      <h3 className="empty-state-title">{title}</h3>
      <p className="empty-state-text">{description}</p>
      {actionLabel && actionHref && (
        <Link href={actionHref} className="btn btn-primary">
          {actionLabel}
        </Link>
      )}
      {actionLabel && !actionHref && onAction && (
        <button type="button" className="btn btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
