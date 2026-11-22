import type { Metadata } from 'next';
import { ProfileSettingsForm } from '../../../components/studio/settings/profile-settings-form';
import { PrivacyRightsPanel } from '../../../components/dpdp/privacy-rights-panel';
import { Shield, Bell, User, KeyRound } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Profile & Account Settings | WAIMS Author Studio',
  description: 'Manage your author profile, 2FA security, notification settings, and DPDP privacy rights.',
};

export default function StudioSettingsPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-8 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Account & Profile Settings</h1>
        <p className="mt-1 text-sm text-ink-2">
          Manage your personal details, credentials, author profile visibility, and data principal rights under DPDP India.
        </p>
      </div>

      {/* Account Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-surface border border-stone-200/80 space-y-2">
          <div className="flex items-center gap-2 text-ink font-semibold text-sm">
            <User className="w-4 h-4 text-blue-600" />
            Author Identity
          </div>
          <p className="text-xs text-ink-2">Public pen name, institutional affiliation, and ORCID sync.</p>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-stone-200/80 space-y-2">
          <div className="flex items-center gap-2 text-ink font-semibold text-sm">
            <KeyRound className="w-4 h-4 text-blue-600" />
            Two-Factor Auth
          </div>
          <p className="text-xs text-ink-2">TOTP authentication enabled for manuscript protection.</p>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-stone-200/80 space-y-2">
          <div className="flex items-center gap-2 text-ink font-semibold text-sm">
            <Bell className="w-4 h-4 text-blue-600" />
            Notifications
          </div>
          <p className="text-xs text-ink-2">Transactional email & WhatsApp review dispatch active.</p>
        </div>
      </div>

      {/* Author Profile & Credentials Editor */}
      <ProfileSettingsForm />

      {/* DPDP India Privacy & Data Principal Rights Section */}
      <section className="space-y-4 pt-6 border-t border-stone-200">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-blue-600" />
          <h2 className="text-lg font-bold text-ink">Data Principal Rights (DPDP Act, 2023)</h2>
        </div>
        <p className="text-xs text-ink-2 leading-relaxed">
          Under Indian data protection regulations, you possess the statutory right to access an export of all personal data held by WAIMS,
          request rectification of inaccurate records, or demand the erasure of personal telemetry and draft manuscripts.
        </p>

        <PrivacyRightsPanel />
      </section>
    </div>
  );
}
