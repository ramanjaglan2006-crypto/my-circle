'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/authContext';
import {
  CircleLogoIcon,
  HomeIcon,
  InboxIcon,
  SearchIcon,
  SettingsIcon,
  UsersIcon,
} from '@/components/Icons';

const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: HomeIcon },
  { href: '/discover', label: 'Discover', icon: SearchIcon },
  { href: '/circle', label: 'My Circle', icon: UsersIcon },
  { href: '/requests', label: 'Requests', icon: InboxIcon },
  { href: '/profile', label: 'Profile', icon: SettingsIcon },
];

export default function AppShell({ children, pendingIncomingCount = 0 }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();

  function handleLogout() {
    logout();
    router.push('/login');
  }

  return (
    <div className="app-frame">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="top-header">
        <div className="header-inner">
          <Link href="/" className="brand-link">
            <span className="brand-mark">
              <CircleLogoIcon />
            </span>
            <span className="brand-name">My Circle</span>
          </Link>

          {isAuthenticated ? (
            <>
              <nav aria-label="Primary" className="desktop-nav">
                <ul className="nav-list">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className={`nav-link${active ? ' nav-link-active' : ''}`}
                          aria-current={active ? 'page' : undefined}
                        >
                          <Icon />
                          <span>{item.label}</span>
                          {item.href === '/requests' && pendingIncomingCount > 0 && (
                            <span className="nav-badge" aria-label={`${pendingIncomingCount} incoming`}>
                              {pendingIncomingCount}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              <div className="header-actions">
                <Link href="/profile" className="user-chip" title={user?.name}>
                  <span className="user-chip-dot" aria-hidden="true" />
                  <span className="user-chip-name">{user?.name}</span>
                </Link>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                  Sign out
                </button>
              </div>
            </>
          ) : (
            <nav aria-label="Authentication" className="auth-header-nav">
              <Link
                href="/login"
                className={`btn btn-sm ${pathname === '/login' ? 'btn-primary' : 'btn-ghost'}`}
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className={`btn btn-sm ${pathname === '/register' ? 'btn-primary' : 'btn-secondary'}`}
              >
                Create account
              </Link>
            </nav>
          )}
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="main-container">
        {children}
      </main>

      {isAuthenticated && (
        <nav aria-label="Mobile navigation" className="mobile-nav">
          <ul className="mobile-nav-list">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`mobile-nav-link${active ? ' mobile-nav-link-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon />
                    <span>{item.label}</span>
                    {item.href === '/requests' && pendingIncomingCount > 0 && (
                      <span className="mobile-nav-badge">{pendingIncomingCount}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}
