import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage, extractFieldErrors } from '../services/apiClient';
import type { Gender, ProfileFor } from '../types/api';
import { APP_BRAND_NAME } from '../utils/formatters';

function calculateClientAge(dobStr: string): number | null {
  if (!dobStr) return null;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [profileFor, setProfileFor] = useState<ProfileFor>('SELF');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<Gender>('FEMALE');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const nextFieldErrors: Record<string, string> = {};

    if (fullName.trim().length < 2) {
      nextFieldErrors.full_name = 'Full name must be at least 2 characters.';
    }
    if (!email.trim().includes('@')) {
      nextFieldErrors.email = 'Please enter a valid email address.';
    }
    if (mobileNumber.replace(/\D/g, '').length < 10) {
      nextFieldErrors.mobile_number = 'Enter a valid 10-digit Indian mobile number or international format.';
    }
    const age = calculateClientAge(dateOfBirth);
    if (age === null) {
      nextFieldErrors.date_of_birth = 'Please select a valid date of birth.';
    } else if (age < 18) {
      nextFieldErrors.date_of_birth = `${APP_BRAND_NAME} is strictly for adults aged 18 and above.`;
    }
    if (password.length < 10) {
      nextFieldErrors.password = 'Password must be at least 10 characters long.';
    }
    if (password !== confirmPassword) {
      nextFieldErrors.confirm_password = 'Passwords do not match.';
    }
    if (!termsAccepted) {
      nextFieldErrors.terms_accepted = 'Please accept the Terms of Use and Privacy Policy.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError('Please correct the highlighted fields below.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        mobile_number: mobileNumber.trim(),
        password,
        date_of_birth: dateOfBirth,
        gender,
        profile_for: profileFor,
        terms_accepted: termsAccepted,
      });
      showToast('Account created! Let us set up your matrimonial profile.', 'success');
      navigate('/profile/edit', { replace: true });
    } catch (err) {
      const apiFields = extractFieldErrors(err);
      setFieldErrors(apiFields);
      setError(extractApiErrorMessage(err, 'Unable to complete registration. Please check your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container auth-page">
      <div className="auth-card auth-card-wide">
        <div className="auth-card-header">
          <span className="badge badge-primary" style={{ marginBottom: '0.6rem' }}>
            <UserPlus size={12} /> Free Matrimonial Registration
          </span>
          <h1>Create Your {APP_BRAND_NAME} Profile</h1>
          <p className="page-subtitle">
            Register thoughtfully for yourself or on behalf of a family member. All accounts require adult verification (18+).
          </p>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="reg-profile-for">
                Profile Created For
              </label>
              <select
                id="reg-profile-for"
                name="profile_for"
                className="form-select"
                value={profileFor}
                onChange={(e) => setProfileFor(e.target.value as ProfileFor)}
              >
                <option value="SELF">Self</option>
                <option value="SON">Son</option>
                <option value="DAUGHTER">Daughter</option>
                <option value="SIBLING">Sibling</option>
                <option value="OTHER">Relative / Friend</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-gender">
                Gender
              </label>
              <select
                id="reg-gender"
                name="gender"
                className="form-select"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
              >
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-full-name">
              Full Name (of Prospective Bride / Groom)
            </label>
            <input
              id="reg-full-name"
              name="full_name"
              type="text"
              className="form-input"
              placeholder="e.g., Aditi Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            {fieldErrors.full_name && <span className="field-error">{fieldErrors.full_name}</span>}
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">
                Email Address
              </label>
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                className="form-input"
                placeholder="aditi@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-mobile">
                Mobile Number
              </label>
              <input
                id="reg-mobile"
                name="mobile_number"
                type="tel"
                autoComplete="tel"
                className="form-input"
                placeholder="9876543210 or +919876543210"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                required
              />
              <span className="form-hint">Kept private until mutual interest acceptance.</span>
              {fieldErrors.mobile_number && <span className="field-error">{fieldErrors.mobile_number}</span>}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-dob">
              Date of Birth
            </label>
            <input
              id="reg-dob"
              name="date_of_birth"
              type="date"
              className="form-input"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              required
            />
            <span className="form-hint">
              Minimum age 18 to register; minimum marriageable age policy (18 female / 21 male) applies before publishing.
            </span>
            {fieldErrors.date_of_birth && <span className="field-error">{fieldErrors.date_of_birth}</span>}
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="reg-password">
                Password
              </label>
              <div className="password-field-wrap">
                <input
                  id="reg-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="form-input"
                  placeholder="At least 10 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-confirm-password">
                Confirm Password
              </label>
              <input
                id="reg-confirm-password"
                name="confirm_password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                className="form-input"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              {fieldErrors.confirm_password && <span className="field-error">{fieldErrors.confirm_password}</span>}
            </div>
          </div>

          <div className="form-group">
            <label className="checkbox-row" htmlFor="reg-terms">
              <input
                id="reg-terms"
                name="terms_accepted"
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
              />
              <span>
                I confirm the registrant is an adult (18+) and accept the {APP_BRAND_NAME} Terms of Use &amp; Privacy Standards.
              </span>
            </label>
            {fieldErrors.terms_accepted && <span className="field-error">{fieldErrors.terms_accepted}</span>}
          </div>

          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Creating Account...' : 'Create Free Profile'}
          </button>
        </form>

        <div className="auth-card-footer">
          <span>Already have an account?</span>{' '}
          <Link to="/login" style={{ fontWeight: 600 }}>
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
