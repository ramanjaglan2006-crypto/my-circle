'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/authContext';
import { useToast } from '@/lib/toastContext';
import { AlertCircleIcon, EyeIcon } from '@/components/Icons';

export default function AuthForm({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const router = useRouter();
  const { login, register } = useAuth();
  const { showSuccess, showError } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [privacySetting, setPrivacySetting] = useState('open');
  const [showPassword, setShowPassword] = useState(false);

  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const emailTrimmed = email.trim();
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed);
  const nameTrimmed = name.trim();
  const nameError =
    isRegister && (touched.name || submitted) && nameTrimmed.length === 0
      ? 'Enter your full name.'
      : '';
  const emailError =
    (touched.email || submitted) && !emailValid
      ? 'Enter an email address in the format you@example.com.'
      : '';
  const passwordError =
    (touched.password || submitted) &&
    (isRegister ? password.length < 8 : password.length === 0)
      ? isRegister
        ? 'Enter a password that is at least 8 characters long.'
        : 'Enter your password.'
      : '';

  function markTouched(field) {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    setFormError('');

    if (
      (isRegister && nameTrimmed.length === 0) ||
      !emailValid ||
      (isRegister ? password.length < 8 : password.length === 0)
    ) {
      const firstInvalid =
        isRegister && nameTrimmed.length === 0
          ? 'auth-name'
          : !emailValid
            ? 'auth-email'
            : 'auth-password';
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        const user = await register({
          name: nameTrimmed,
          email: emailTrimmed,
          password,
          bio: bio.trim(),
          location: location.trim(),
          privacySetting,
        });
        showSuccess(`Welcome to My Circle, ${user.name}!`);
      } else {
        const user = await login({ email: emailTrimmed, password });
        showSuccess(`Signed in as ${user.name}.`);
      }
      router.push('/');
    } catch (err) {
      const message = err?.message || 'Authentication failed. Please check your details.';
      setFormError(message);
      showError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card" aria-labelledby="auth-heading">
      <div className="auth-card-header">
        <h1 id="auth-heading">{isRegister ? 'Create your account' : 'Sign in to My Circle'}</h1>
        <p className="muted-text">
          {isRegister
            ? 'Set up your profile and choose how people can add you to their circle.'
            : 'Welcome back. Sign in to view your circle, requests, and activity.'}
        </p>
      </div>

      {formError && (
        <div className="alert-box alert-error" role="alert">
          <span className="alert-icon" aria-hidden="true">
            <AlertCircleIcon />
          </span>
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="stack-form">
        {isRegister && (
          <div className="field">
            <label htmlFor="auth-name">
              Full name <span aria-hidden="true">*</span>
            </label>
            <input
              id="auth-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              maxLength={100}
              enterKeyHint="next"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => markTouched('name')}
              aria-invalid={nameError ? 'true' : 'false'}
              aria-describedby={nameError ? 'auth-name-error' : undefined}
              className={nameError ? 'input-invalid' : ''}
            />
            {nameError && (
              <p id="auth-name-error" className="field-error">
                <span role="img" aria-label="Error">
                  Error:
                </span>{' '}
                {nameError}
              </p>
            )}
          </div>
        )}

        <div className="field">
          <label htmlFor="auth-email">
            Email address <span aria-hidden="true">*</span>
          </label>
          <span id="auth-email-hint" className="field-hint">
            Format: you@example.com
          </span>
          <input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            required
            maxLength={254}
            enterKeyHint="next"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => markTouched('email')}
            aria-invalid={emailError ? 'true' : 'false'}
            aria-describedby={emailError ? 'auth-email-hint auth-email-error' : 'auth-email-hint'}
            className={emailError ? 'input-invalid' : ''}
          />
          {emailError && (
            <p id="auth-email-error" className="field-error">
              <span role="img" aria-label="Error">
                Error:
              </span>{' '}
              {emailError}
            </p>
          )}
        </div>

        <div className="field">
          <div className="label-row">
            <label htmlFor="auth-password">
              Password <span aria-hidden="true">*</span>
            </label>
            <button
              type="button"
              className="password-toggle"
              aria-pressed={showPassword}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-describedby="toggle-password-note"
              onClick={() => setShowPassword((prev) => !prev)}
            >
              <EyeIcon off={showPassword} />
              <span>{showPassword ? 'Hide' : 'Show'}</span>
            </button>
          </div>
          <span id="toggle-password-note" className="visually-hidden">
            Warning: showing your password displays it on the screen.
          </span>
          {isRegister && (
            <span id="auth-password-hint" className="field-hint">
              Use at least 8 characters.
            </span>
          )}
          <input
            id="auth-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            required
            minLength={isRegister ? 8 : 1}
            maxLength={128}
            enterKeyHint={isRegister ? 'next' : 'done'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => markTouched('password')}
            aria-invalid={passwordError ? 'true' : 'false'}
            aria-describedby={
              [isRegister ? 'auth-password-hint' : '', passwordError ? 'auth-password-error' : '']
                .filter(Boolean)
                .join(' ') || undefined
            }
            className={passwordError ? 'input-invalid' : ''}
          />
          {passwordError && (
            <p id="auth-password-error" className="field-error">
              <span role="img" aria-label="Error">
                Error:
              </span>{' '}
              {passwordError}
            </p>
          )}
        </div>

        {isRegister && (
          <>
            <div className="field">
              <label htmlFor="auth-location">Location (optional)</label>
              <span id="auth-location-hint" className="field-hint">
                City, region, or time zone so people nearby or in your area can find you.
              </span>
              <input
                id="auth-location"
                name="location"
                type="text"
                maxLength={120}
                enterKeyHint="next"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                aria-describedby="auth-location-hint"
              />
            </div>

            <div className="field">
              <label htmlFor="auth-bio">Short bio (optional)</label>
              <span id="auth-bio-hint" className="field-hint">
                What are you working on or hoping to connect around? ({bio.length}/500)
              </span>
              <textarea
                id="auth-bio"
                name="bio"
                rows={3}
                maxLength={500}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                aria-describedby="auth-bio-hint"
              />
            </div>

            <fieldset className="privacy-fieldset">
              <legend>Circle privacy setting</legend>
              <label className="radio-option" htmlFor="reg-privacy-open">
                <input
                  id="reg-privacy-open"
                  type="radio"
                  name="privacySetting"
                  value="open"
                  checked={privacySetting === 'open'}
                  onChange={() => setPrivacySetting('open')}
                />
                <span>
                  <strong>Open</strong>
                  <span className="radio-desc">Anyone can add you to their circle immediately.</span>
                </span>
              </label>
              <label className="radio-option" htmlFor="reg-privacy-approval">
                <input
                  id="reg-privacy-approval"
                  type="radio"
                  name="privacySetting"
                  value="approval"
                  checked={privacySetting === 'approval'}
                  onChange={() => setPrivacySetting('approval')}
                />
                <span>
                  <strong>Approval required</strong>
                  <span className="radio-desc">
                    Adding you sends a pending request that you can accept or decline.
                  </span>
                </span>
              </label>
            </fieldset>
          </>
        )}

        <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
          {submitting
            ? isRegister
              ? 'Creating account…'
              : 'Signing in…'
            : isRegister
              ? 'Create account'
              : 'Sign in'}
        </button>
      </form>

      <p className="auth-switch">
        {isRegister ? (
          <>
            Already have an account? <Link href="/login">Sign in</Link>
          </>
        ) : (
          <>
            New to My Circle? <Link href="/register">Create an account</Link>
          </>
        )}
      </p>
    </section>
  );
}
