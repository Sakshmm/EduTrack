import { useState } from "react";
import { Pencil, UserPlus, Users } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { formatDateTime } from "../../lib/format";
import {
  Alert, Badge, Button, Card, CardHeader, EmptyState, Input, PageHeader, Pagination, Select, Skeleton, Table, TBody, Td, Th, THead
} from "../../components/ui";
import { UserFormDialog } from "./UserFormDialog";

const ROLE_TONE = { admin: "info", teacher: "brand", student: "neutral" };

export default function UsersPage() {
  const { user: me } = useAuth();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(undefined);
  const [notice, setNotice] = useState("");
  const q = useDebouncedValue(query);

  const { data: departments } = useFetch(
    signal => api.get("/departments", { signal }).then(response => response.data.departments),
    []
  );
  const { data, loading, error, reload } = useFetch(
    signal => api.get("/admin/users", { signal, params: { page, limit: 15, q: q || undefined, role: role || undefined, status } })
      .then(response => response.data),
    [page, q, role, status]
  );

  const resetPage = setter => event => { setter(event.target.value); setPage(1); };

  return (
    <>
      <PageHeader
        title="Users"
        description="Create accounts, change roles and deactivate access."
        actions={<Button icon={UserPlus} onClick={() => { setNotice(""); setEditing(null); }}>Create account</Button>}
      />
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

      <Card>
        <CardHeader
          title="All accounts"
          description={data ? `${data.pagination.total} matching` : "Loading…"}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input type="search" aria-label="Search users" placeholder="Name or email" value={query} onChange={resetPage(setQuery)} className="h-9 sm:w-52" />
              <Select aria-label="Filter by role" value={role} onChange={resetPage(setRole)} className="h-9 sm:w-36">
                <option value="">All roles</option>
                <option value="student">Students</option>
                <option value="teacher">Teachers</option>
                <option value="admin">Admins</option>
              </Select>
              <Select aria-label="Filter by status" value={status} onChange={resetPage(setStatus)} className="h-9 sm:w-36">
                <option value="all">Any status</option>
                <option value="active">Active</option>
                <option value="inactive">Deactivated</option>
              </Select>
            </div>
          }
        />
        {loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1, 2].map(key => <Skeleton key={key} className="h-10 w-full" />)}</div>
        ) : data?.users.length ? (
          <Table minWidth={760}>
            <THead><Th>Name</Th><Th>Role</Th><Th>Department</Th><Th>Status</Th><Th>Created</Th><Th className="text-right">Actions</Th></THead>
            <TBody>
              {data.users.map(user => (
                <tr key={user.id}>
                  <Td>
                    <p className="font-medium">{user.name}{String(user.id) === String(me.id) && <span className="ml-1.5 text-xs text-fg-subtle">(you)</span>}</p>
                    <p className="text-xs text-fg-subtle">{user.email}</p>
                  </Td>
                  <Td><Badge tone={ROLE_TONE[user.role]}>{user.role}</Badge></Td>
                  <Td className="text-fg-muted">{user.department?.code ?? "—"}</Td>
                  <Td>{user.isActive ? <Badge tone="success">Active</Badge> : <Badge tone="danger">Deactivated</Badge>}</Td>
                  <Td className="text-fg-muted">{formatDateTime(user.createdAt)}</Td>
                  <Td className="text-right">
                    <Button variant="ghost" size="sm" icon={Pencil} onClick={() => { setNotice(""); setEditing(user); }}>Edit</Button>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={Users} title="No accounts match" />
        )}
        <Pagination pagination={data?.pagination} onChange={setPage} />
      </Card>

      {editing !== undefined && (
        <UserFormDialog
          key={editing?.id ?? "new"}
          user={editing}
          departments={departments ?? []}
          currentUserId={me.id}
          onClose={() => setEditing(undefined)}
          onSaved={message => { setEditing(undefined); setNotice(message); reload(); }}
        />
      )}
    </>
  );
}
