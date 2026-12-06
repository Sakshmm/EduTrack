import { useState } from "react";
import { Megaphone } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { Alert, Button, Card, CardBody, CardHeader, FormField, Input, PageHeader, Select, Textarea } from "../../components/ui";

const ROLE_AUDIENCES = [
  { value: "all", label: "Everyone" },
  { value: "students", label: "All students" },
  { value: "teachers", label: "All teachers" }
];

/** Admins: everyone / a role / a course. Teachers: one of their courses. */
export default function AnnouncementsPage() {
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const { data: courses } = useFetch(
    signal => api.get("/courses", { signal, params: { limit: 100 } }).then(response => response.data.courses),
    []
  );

  const [form, setForm] = useState({ target: isAdmin ? "all" : "", title: "", message: "" });
  const [sent, setSent] = useState("");

  const send = useAsyncAction(async () => {
    const isCourse = !ROLE_AUDIENCES.some(option => option.value === form.target);
    const { data } = await api.post("/notifications/announcements", {
      title: form.title,
      message: form.message,
      ...(isCourse ? { courseId: form.target } : { audience: form.target })
    });
    setSent(data.message);
    setForm(previous => ({ ...previous, title: "", message: "" }));
  });

  const update = field => event => { setSent(""); setForm(previous => ({ ...previous, [field]: event.target.value })); };

  return (
    <>
      <PageHeader title="Announcements" description="Send an in-app notification to a group of people." />
      <Card className="max-w-2xl">
        <CardHeader title="New announcement" />
        <CardBody>
          <form
            className="space-y-4"
            onSubmit={event => { event.preventDefault(); send.run(); }}
          >
            <FormField label="Send to" error={send.fieldErrors.courseId || send.fieldErrors.audience}>
              {props => (
                <Select {...props} value={form.target} onChange={update("target")} required>
                  {!isAdmin && <option value="" disabled>Choose one of your courses</option>}
                  {isAdmin && ROLE_AUDIENCES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                  {(courses ?? []).map(course => (
                    <option key={course.id} value={course.id}>Students of {course.code}: {course.title}</option>
                  ))}
                </Select>
              )}
            </FormField>
            <FormField label="Title" error={send.fieldErrors.title}>
              {props => <Input {...props} value={form.title} onChange={update("title")} maxLength={120} required />}
            </FormField>
            <FormField label="Message (optional)" error={send.fieldErrors.message}>
              {props => <Textarea {...props} value={form.message} onChange={update("message")} maxLength={1000} />}
            </FormField>

            {send.error && <Alert tone="danger">{send.error}</Alert>}
            {sent && <Alert tone="success">{sent}</Alert>}

            <div className="flex justify-end">
              <Button type="submit" icon={Megaphone} loading={send.pending} disabled={!form.target || !form.title.trim()}>
                Send announcement
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </>
  );
}
