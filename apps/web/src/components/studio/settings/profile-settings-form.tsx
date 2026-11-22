'use client';

import * as React from 'react';
import {
  User,
  Mail,
  Phone,
  Briefcase,
  Building,
  Globe,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Save,
  Lock,
} from 'lucide-react';

export function ProfileSettingsForm({ initialUser }: { initialUser?: any }) {
  const [activeTab, setActiveTab] = React.useState<'profile' | 'security'>('profile');
  const [isLoading, setIsLoading] = React.useState(false);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Profile fields
  const [name, setName] = React.useState(initialUser?.name || '');
  const [email, setEmail] = React.useState(initialUser?.email || '');
  const [mobile, setMobile] = React.useState(initialUser?.mobile || '');
  const [designation, setDesignation] = React.useState(initialUser?.designation || '');
  const [institution, setInstitution] = React.useState(initialUser?.institution || '');
  const [about, setAbout] = React.useState(initialUser?.about || '');
  const [achievements, setAchievements] = React.useState(initialUser?.achievements || '');
  const [orcidId, setOrcidId] = React.useState(initialUser?.orcidId || '');
  const [googleScholarId, setGoogleScholarId] = React.useState(initialUser?.googleScholarId || '');
  const [websiteUrl, setWebsiteUrl] = React.useState(initialUser?.websiteUrl || '');

  // Password fields
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');

  // Fetch fresh profile on mount if not provided
  React.useEffect(() => {
    fetch('/api/studio/profile')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.user) {
          const u = data.user;
          setName(u.name || '');
          setEmail(u.email || '');
          setMobile(u.mobile || '');
          setDesignation(u.designation || '');
          setInstitution(u.institution || '');
          setAbout(u.about || '');
          setAchievements(u.achievements || '');
          setOrcidId(u.orcidId || '');
          setGoogleScholarId(u.googleScholarId || '');
          setWebsiteUrl(u.websiteUrl || '');
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/studio/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          mobile,
          designation,
          institution,
          about,
          achievements,
          orcidId,
          googleScholarId,
          websiteUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update profile');
      }

      setSuccessMsg('Your profile has been saved successfully!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error saving profile');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      setIsLoading(false);
      return;
    }

    if (newPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/studio/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to change password');
      }

      setSuccessMsg('Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error changing password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Alert Notices */}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13.5px] text-emerald-800 shadow-sm" role="status">
          <CheckCircle2 size={17} className="text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13.5px] text-red-800 shadow-sm" role="alert">
          <AlertCircle size={17} className="text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <div className="flex border-b border-[var(--p-border)]">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 px-5 py-3 text-[14px] font-semibold border-b-2 transition-all ${
            activeTab === 'profile'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-ink-2 hover:text-ink'
          }`}
        >
          <User size={16} />
          Profile & Author Identity
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`flex items-center gap-2 px-5 py-3 text-[14px] font-semibold border-b-2 transition-all ${
            activeTab === 'security'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-ink-2 hover:text-ink'
          }`}
        >
          <Lock size={16} />
          Security & Password
        </button>
      </div>

      {/* Tab 1: Profile & Identity */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="p-card solid !p-6 space-y-6 shadow-sm">
            <h3 className="text-[16px] font-semibold text-ink flex items-center gap-2">
              <User size={18} className="text-blue-600" />
              Personal & Contact Information
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-ink-2">Full Name / Pen Name</label>
                <div className="p-affix">
                  <User size={15} className="wi" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Dr. Vaibhav Chordia"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-ink-2">Email Address</label>
                <div className="p-affix">
                  <Mail size={15} className="wi" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="author@example.com"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-ink-2">Mobile / WhatsApp Number</label>
                <div className="p-affix">
                  <Phone size={15} className="wi" />
                  <input
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-ink-2">Designation / Role Title</label>
                <div className="p-affix">
                  <Briefcase size={15} className="wi" />
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g. Associate Professor / Author"
                  />
                </div>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-[12.5px] font-medium text-ink-2">Institutional Affiliation</label>
                <div className="p-affix">
                  <Building size={15} className="wi" />
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="e.g. Indian Institute of Technology Delhi"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[12.5px] font-medium text-ink-2">About / Biography</label>
              <textarea
                rows={4}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                placeholder="Write a brief scholarly bio or author introduction that appears on your published books and profile..."
                className="w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] p-3 text-[13px] text-ink outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[12.5px] font-medium text-ink-2">Key Achievements & Honors</label>
              <textarea
                rows={3}
                value={achievements}
                onChange={(e) => setAchievements(e.target.value)}
                placeholder="List major awards, fellowships, grants, degrees, or notable publications..."
                className="w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] p-3 text-[13px] text-ink outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Academic & Social Identifiers */}
          <div className="p-card solid !p-6 space-y-4 shadow-sm">
            <h3 className="text-[16px] font-semibold text-ink flex items-center gap-2">
              <Globe size={18} className="text-blue-600" />
              Scholarly Identifiers & Links
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-ink-2">ORCID iD</label>
                <input
                  type="text"
                  value={orcidId}
                  onChange={(e) => setOrcidId(e.target.value)}
                  placeholder="0000-0002-1825-0097"
                  className="w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] p-2.5 text-[13px] text-ink outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-ink-2">Google Scholar Profile ID</label>
                <input
                  type="text"
                  value={googleScholarId}
                  onChange={(e) => setGoogleScholarId(e.target.value)}
                  placeholder="e.g. ABCD1234EF"
                  className="w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] p-2.5 text-[13px] text-ink outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-ink-2">Website / Portfolio URL</label>
                <input
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://mywebsite.com"
                  className="w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] p-2.5 text-[13px] text-ink outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isLoading}
              className="p-btn primary !px-6 !py-2.5 flex items-center gap-2 shadow-sm"
            >
              <Save size={16} />
              {isLoading ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Security & Password */}
      {activeTab === 'security' && (
        <form onSubmit={handleUpdatePassword} className="space-y-6">
          <div className="p-card solid !p-6 space-y-5 shadow-sm max-w-xl">
            <h3 className="text-[16px] font-semibold text-ink flex items-center gap-2">
              <KeyRound size={18} className="text-blue-600" />
              Change Password
            </h3>
            <p className="text-[13px] text-ink-2">
              Ensure your account uses a strong password with at least 8 characters, numbers, and symbols.
            </p>

            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-ink-2">Current Password (optional if signing in via Google)</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] p-2.5 text-[13px] text-ink outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-ink-2">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  required
                  className="w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] p-2.5 text-[13px] text-ink outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-ink-2">Confirm New Password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  required
                  className="w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] p-2.5 text-[13px] text-ink outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="p-btn primary !px-6 !py-2.5 flex items-center gap-2 shadow-sm"
              >
                <Lock size={16} />
                {isLoading ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
