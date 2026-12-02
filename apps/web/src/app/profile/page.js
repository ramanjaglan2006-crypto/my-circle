'use client';

import { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/authContext';
import { useToast } from '@/lib/toastContext';
import RequireAuth from '@/components/RequireAuth';
import { AlertCircleIcon, CheckCircleIcon } from '@/components/Icons';

export default function ProfilePage() {
  const { user, token, updateUser } = useAuth();
  const { showSuccess } = useToast();

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [bio, setBio] = useState('');
  const [privacySetting, setPrivacySetting] = useState('open');
  const [pendingIncomingCount, setPendingIncomingCount] = useState(0);

  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setLocation(user.location || '');
      setBio(user.bio || '');
      setPrivacySetting(user.privacySetting || 'open');
    }
  }, [user]);

  useEffect(() => {
    if (!token) return;
    apiFetch('/relationships', { token })
      .then((data) => setPendingIncomingCount(data.counts?.pendingIncoming || 0))
      .catch(() => {});
  }, [token]);

  const nameInvalid = touched && !name.trim();

  async function handleSubmit(event) {
    event.preventDefault();
    setTouched(true);
    setSaveError('');
    setSaveSuccess('');

    if (!name.trim()) {
      return;
    }

    setSaving(true);
    try {
      const data = await apiFetch('/profile', {
        method: 'PATCH',
        token,
        body: {
          name: name.trim(),
          location: location.trim(),
          bio: bio.trim(),
          privacySetting,
        },
      });
      updateUser(data.user);
      setSaveSuccess('Profile and privacy settings saved.');
      showSuccess('Profile updated.');
    } catch (err) {
      setSaveError(
        err instanceof ApiError ? err.message : 'Unable to save profile changes right now.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <RequireAuth pendingIncomingCount={pendingIncomingCount}>
      <div className="profile-layout">
        <div className="page-header">
          <div>
            <h1 className="page-title">Profile &amp; privacy</h1>
            <p className="page-subtitle">
              Keep your details fresh for people discovering you, and choose how new circle
              additions work.
            </p>
          </div>
        </div>

        <section className="card profile-card" aria-label="Edit profile and privacy">
          {saveError && (
            <div className="alert-banner alert-banner-error" role="alert">
              <div className="alert-banner-body">
                <span className="alert-banner-icon" aria-hidden="true">
                  <AlertCircleIcon />
                </span>
                <p className="alert-banner-text">{saveError}</p>
              </div>
            </div>
          )}

          {saveSuccess && (
            <div className="alert-banner alert-banner-success" role="status">
              <div className="alert-banner-body">
                <span className="alert-banner-icon" aria-hidden="true">
                  <CheckCircleIcon />
                </span>
                <p className="alert-banner-text">{saveSuccess}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="stack-form">
            <div className="field">
              <label htmlFor="profile-email" className="field-label">
                Account email
              </label>
              <input
                id="profile-email"
                type="email"
                value={user?.email || ''}
                readOnly
                disabled
                className="input"
              />
            </div>

            <div className="field">
              <label htmlFor="profile-name" className="field-label">
                Full name <span aria-hidden="true">*</span>
              </label>
              <input
                id="profile-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={100}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => setTouched(true)}
                aria-invalid={nameInvalid ? 'true' : 'false'}
                aria-describedby={nameInvalid ? 'profile-name-error' : undefined}
                className={`input ${nameInvalid ? 'input-invalid' : ''}`}
              />
              {nameInvalid && (
                <p id="profile-name-error" className="field-error">
                  <AlertCircleIcon />
                  <span>Full name is required.</span>
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor="profile-location" className="field-label">
                Location
              </label>
              <span id="profile-location-hint" className="field-hint">
                Up to 120 characters. Helps people nearby or in similar timezones find you.
              </span>
              <input
                id="profile-location"
                name="location"
                type="text"
                maxLength={120}
                aria-describedby="profile-location-hint"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, neighborhood, or remote"
                className="input"
              />
            </div>

            <div className="field">
              <div className="label-row">
                <label htmlFor="profile-bio" className="field-label">
                  Bio
                </label>
                <span className="field-hint">{bio.length}/500</span>
              </div>
              <textarea
                id="profile-bio"
                name="bio"
                rows={4}
                maxLength={500}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share what you're working on, interests, or how you like to connect."
                className="input textarea"
              />
            </div>

            <fieldset className="privacy-fieldset">
              <legend className="field-label">Circle privacy setting</legend>
              <div className="radio-group">
                <label className="radio-card">
                  <input
                    type="radio"
                    name="privacySetting"
                    value="open"
                    checked={privacySetting === 'open'}
                    onChange={(e) => setPrivacySetting(e.target.value)}
                  />
                  <div>
                    <strong>Open</strong>
                    <p>Anyone can add you to their circle immediately without waiting.</p>
                  </div>
                </label>

                <label className="radio-card">
                  <input
                    type="radio"
                    name="privacySetting"
                    value="approval"
                    checked={privacySetting === 'approval'}
                    onChange={(e) => setPrivacySetting(e.target.value)}
                  />
                  <div>
                    <strong>Approval required</strong>
                    <p>
                      Anyone who wants to add you sends a pending request for you to accept or
                      decline.
                    </p>
                  </div>
                </label>
              </div>
            </fieldset>

            <p className="note-callout">
              Privacy changes apply only to future circle additions. Existing active relationships
              and pending requests remain unchanged.
            </p>

            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving changes...' : 'Save changes'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </RequireAuth>
  );
}
