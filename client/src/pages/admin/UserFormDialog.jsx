import { useState } from "react";
import { api } from "../../lib/api";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { Alert, Button, Dialog, FormField, Input, Select } from "../../components/ui";

/** Create (user = null) or edit an account. Editing can reset the password. */
export function UserFormDialog({ user, departments, currentUserId, onClose, onSaved }) {
  const editing = Boolean(user);
  const isSelf = editing && String(user.id) === String(currentUserId);
  const [form, setForm] = useState({
    name: user?.name ?? "",
    email: user?.email ?? "",
    role: user?.role ?? "student",
    departmentId: user?.department?._id ?? user?.departmentId ?? "",
    isActive: user?.isActive ?? true,
    password: ""
  });

  const save = useAsyncAction(async () => {
    const body = editing
      ? {
        name: form.name,
        role: form.role,
        departmentId: form.departmentId || null,
        isActive: form.isActive,
        ...(form.password ? { password: form.password } : {})
      }
      : { ...form, departmentId: form.departmentId || null, isActive: undefined };
    const { data } = editing
      ? await api.patch(`/admin/users/${user.id}`, body)
      : await api.post("/admin/users", body);
    onSaved(data.message);
  });

  const update = field => event => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm(previous => ({ ...previous, [field]: value }));
  };
  const errors = save.fieldErrors;

  return (
    <Dialog
      open
      onClose={onClose}
      title={editing ? `Edit ${user.name}` : "Create account"}
      description={editing ? user.email : "The person signs in with this email and password."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="user-form" loading={save.pending}>{editing ? "Save changes" : "Create account"}</Button>
        </>
      }
    >
      <form id="user-form" className="space-y-4" onSubmit={event => { event.preventDefault(); save.run(); }}>
        <FormField label="Full name" error={errors.name}>
          {props => <Input {...props} value={form.name} onChange={update("name")} maxLength={100} required />}
        </FormField>
        {!editing && (
          <FormField label="Email" error={errors.email}>
            {props => <Input {...props} type="email" value={form.email} onChange={update("email")} required />}
          </FormField>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Role" error={errors.role} hint={isSelf ? "You cannot change your own role." : undefined}>
            {props => (
              <Select {...props} value={form.role} onChange={update("role")} disabled={isSelf}>
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
                <option value="admin">Admin</option>
              </Select>
            )}
          </FormField>
          <FormField label="Department" error={errors.departmentId}>
            {props => (
              <Select {...props} value={form.departmentId} onChange={update("departmentId")}>
                <option value="">None</option>
                {departments.map(department => <option key={department.id} value={department.id}>{department.name}</option>)}
              </Select>
            )}
          </FormField>
        </div>
        <FormField
          label={editing ? "New password (leave blank to keep the current one)" : "Temporary password"}
          error={errors.password}
          hint="At least 8 characters."
        >
          {props => <Input {...props} type="password" autoComplete="new-password" value={form.password} onChange={update("password")} required={!editing} minLength={8} />}
        </FormField>
        {editing && (
          <label className="flex items-center gap-2.5 text-[13px]">
            <input type="checkbox" checked={form.isActive} onChange={update("isActive")} disabled={isSelf} className="size-4 accent-brand-600" />
            Account is active (deactivated accounts cannot sign in)
          </label>
        )}
        {save.error && <Alert tone="danger">{save.error}</Alert>}
      </form>
    </Dialog>
  );
}
