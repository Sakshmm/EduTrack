import { useState } from "react";
import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import {
  Alert, Button, Card, CardHeader, ConfirmDialog, Dialog, EmptyState, FormField, Input, PageHeader, Skeleton,
  Table, TBody, Td, Textarea, Th, THead
} from "../../components/ui";

function DepartmentDialog({ department, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: department?.name ?? "",
    code: department?.code ?? "",
    description: department?.description ?? ""
  });
  const save = useAsyncAction(async () => {
    const { data } = department
      ? await api.patch(`/departments/${department.id}`, form)
      : await api.post("/departments", form);
    onSaved(data.message);
  });
  const update = field => event => setForm(previous => ({ ...previous, [field]: event.target.value }));

  return (
    <Dialog
      open
      onClose={onClose}
      title={department ? "Edit department" : "New department"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="department-form" loading={save.pending}>Save</Button>
        </>
      }
    >
      <form id="department-form" className="space-y-4" onSubmit={event => { event.preventDefault(); save.run(); }}>
        <FormField label="Name" error={save.fieldErrors.name}>
          {props => <Input {...props} value={form.name} onChange={update("name")} maxLength={120} required />}
        </FormField>
        <FormField label="Code" hint="Short identifier, e.g. CSE." error={save.fieldErrors.code}>
          {props => <Input {...props} value={form.code} onChange={update("code")} maxLength={12} required />}
        </FormField>
        <FormField label="Description" error={save.fieldErrors.description}>
          {props => <Textarea {...props} value={form.description} onChange={update("description")} maxLength={1000} />}
        </FormField>
        {save.error && <Alert tone="danger">{save.error}</Alert>}
      </form>
    </Dialog>
  );
}

export default function DepartmentsPage() {
  const [editing, setEditing] = useState(undefined);
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState("");
  const { data: departments, loading, error, reload } = useFetch(
    signal => api.get("/departments", { signal }).then(response => response.data.departments),
    []
  );

  const remove = useAsyncAction(async department => {
    await api.delete(`/departments/${department.id}`);
    setDeleting(null);
    setNotice(`${department.name} was deleted.`);
    reload();
  });

  return (
    <>
      <PageHeader
        title="Departments"
        description="Academic departments that courses and people belong to."
        actions={<Button icon={Plus} onClick={() => { setNotice(""); setEditing(null); }}>New department</Button>}
      />
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

      <Card>
        <CardHeader title="All departments" />
        {loading && !departments ? (
          <div className="space-y-3 p-5">{[0, 1].map(key => <Skeleton key={key} className="h-10 w-full" />)}</div>
        ) : departments?.length ? (
          <Table minWidth={560}>
            <THead><Th>Code</Th><Th>Name</Th><Th className="text-right">Courses</Th><Th className="text-right">Actions</Th></THead>
            <TBody>
              {departments.map(department => (
                <tr key={department.id}>
                  <Td className="font-semibold text-brand-700">{department.code}</Td>
                  <Td>
                    <p className="font-medium">{department.name}</p>
                    {department.description && <p className="text-xs text-fg-subtle">{department.description}</p>}
                  </Td>
                  <Td className="text-right tabular-nums">{department.courseCount}</Td>
                  <Td className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="sm" icon={Pencil} onClick={() => { setNotice(""); setEditing(department); }}>Edit</Button>
                    <Button variant="ghost" size="sm" icon={Trash2} onClick={() => { remove.reset(); setDeleting(department); }}>Delete</Button>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={Building2} title="No departments yet" />
        )}
      </Card>

      {editing !== undefined && (
        <DepartmentDialog
          key={editing?.id ?? "new"}
          department={editing}
          onClose={() => setEditing(undefined)}
          onSaved={message => { setEditing(undefined); setNotice(message); reload(); }}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => remove.run(deleting)}
        pending={remove.pending}
        error={remove.error}
        title="Delete department?"
        message={deleting ? `${deleting.name} can only be deleted once no courses or people belong to it.` : ""}
      />
    </>
  );
}
