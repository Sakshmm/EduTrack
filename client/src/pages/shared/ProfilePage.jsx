import { useState } from "react";
import { KeyRound, Save } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../hooks/useAuth";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { Alert, Badge, Button, Card, CardBody, CardHeader, FormField, Input, PageHeader } from "../../components/ui";

/** Profile & settings for every role. Email and role are managed by admins. */
export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState({ name: user.name, goal: String(user.preferences?.dailyFocusGoalMinutes ?? 120) });
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [notice, setNotice] = useState({ profile: "", password: "" });

  const saveProfile = useAsyncAction(async () => {
    const body = { name: profile.name, ...(user.role === "student" ? { preferences: { dailyFocusGoalMinutes: Number(profile.goal) } } : {}) };
    const { data } = await api.patch("/me", body);
    updateUser(data.user);
    setNotice(previous => ({ ...previous, profile: "Profile saved." }));
  });

  const changePassword = useAsyncAction(async () => {
    await api.post("/me/password", { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword });
    setPasswords({ currentPassword: "", newPassword: "", confirm: "" });
    setNotice(previous => ({ ...previous, password: "Password changed." }));
  });
  const mismatch = passwords.confirm && passwords.confirm !== passwords.newPassword;

  return (
    <>
      <PageHeader title="Profile & settings" description="Your account details and personal preferences." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" />
          <CardBody>
            <form className="space-y-4" onSubmit={event => { event.preventDefault(); setNotice({ ...notice, profile: "" }); saveProfile.run(); }}>
              <FormField label="Full name" error={saveProfile.fieldErrors.name}>
                {props => <Input {...props} value={profile.name} maxLength={100} onChange={event => setProfile({ ...profile, name: event.target.value })} required />}
              </FormField>
              <FormField label="Email" hint="Managed by your institution's administrator.">
                {props => <Input {...props} value={user.email} disabled />}
              </FormField>
              <div className="flex items-center gap-2 text-[13px]"><span className="text-fg-subtle">Role</span><Badge tone="brand">{user.role}</Badge></div>
              {user.role === "student" && (
                <FormField label="Daily focus goal (minutes)" hint="Used by the Focus page and your learning analytics." error={saveProfile.fieldErrors["preferences.dailyFocusGoalMinutes"]}>
                  {props => <Input {...props} type="number" min={10} max={720} value={profile.goal} onChange={event => setProfile({ ...profile, goal: event.target.value })} />}
                </FormField>
              )}
              {saveProfile.error && <Alert tone="danger">{saveProfile.error}</Alert>}
              {notice.profile && <Alert tone="success">{notice.profile}</Alert>}
              <Button type="submit" icon={Save} loading={saveProfile.pending}>Save profile</Button>
            </form>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Change password" />
          <CardBody>
            <form className="space-y-4" onSubmit={event => { event.preventDefault(); setNotice({ ...notice, password: "" }); if (!mismatch) changePassword.run(); }}>
              <FormField label="Current password" error={changePassword.fieldErrors.currentPassword}>
                {props => <Input {...props} type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={event => setPasswords({ ...passwords, currentPassword: event.target.value })} required />}
              </FormField>
              <FormField label="New password" hint="At least 8 characters." error={changePassword.fieldErrors.newPassword}>
                {props => <Input {...props} type="password" autoComplete="new-password" minLength={8} value={passwords.newPassword} onChange={event => setPasswords({ ...passwords, newPassword: event.target.value })} required />}
              </FormField>
              <FormField label="Confirm new password" error={mismatch ? "Passwords do not match." : undefined}>
                {props => <Input {...props} type="password" autoComplete="new-password" value={passwords.confirm} onChange={event => setPasswords({ ...passwords, confirm: event.target.value })} required />}
              </FormField>
              {changePassword.error && !changePassword.fieldErrors.currentPassword && <Alert tone="danger">{changePassword.error}</Alert>}
              {notice.password && <Alert tone="success">{notice.password}</Alert>}
              <Button type="submit" icon={KeyRound} loading={changePassword.pending} disabled={Boolean(mismatch)}>Change password</Button>
            </form>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
