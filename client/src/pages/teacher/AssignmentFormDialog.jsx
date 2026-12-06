import { useState } from "react";
import { api } from "../../lib/api";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { Alert, Button, Dialog, FormField, Input, Select, Textarea } from "../../components/ui";

/** Date → value for <input type="datetime-local"> in the user's timezone. */
function toLocalInput(value) {
  const date = value ? new Date(value) : new Date(Date.now() + 7 * 86_400_000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function initialForm(assignment) {
  return {
    title: assignment?.title ?? "",
    description: assignment?.description ?? "",
    dueDate: toLocalInput(assignment?.dueDate),
    courseId: assignment ? String(assignment.courseId ?? "") : "",
    maxMarks: String(assignment?.maxMarks ?? 100),
    allowLateSubmissions: assignment?.allowLateSubmissions ?? true
  };
}

/** Create (assignment = null) or edit an assignment. */
export function AssignmentFormDialog({ open, assignment, courses, onClose, onSaved }) {
  const [form, setForm] = useState(() => initialForm(assignment));
  const editing = Boolean(assignment);

  const save = useAsyncAction(async () => {
    const body = {
      title: form.title,
      description: form.description,
      // The browser gives local time; send an absolute ISO timestamp.
      dueDate: new Date(form.dueDate).toISOString(),
      courseId: form.courseId || null,
      maxMarks: Number(form.maxMarks),
      allowLateSubmissions: form.allowLateSubmissions
    };
    const { data } = editing
      ? await api.patch(`/assignments/${assignment.id}`, body)
      : await api.post("/assignments", body);
    onSaved(data.message);
  });

  const update = field => event => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm(previous => ({ ...previous, [field]: value }));
  };
  const errors = save.fieldErrors;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? "Edit assignment" : "New assignment"}
      description={editing ? undefined : "Students enrolled in the course are notified when you publish it."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="assignment-form" loading={save.pending}>{editing ? "Save changes" : "Publish assignment"}</Button>
        </>
      }
    >
      <form id="assignment-form" className="grid gap-4 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); save.run(); }}>
        <FormField label="Title" error={errors.title} className="sm:col-span-2">
          {props => <Input {...props} value={form.title} onChange={update("title")} maxLength={200} required />}
        </FormField>
        <FormField label="Description" error={errors.description} className="sm:col-span-2">
          {props => <Textarea {...props} value={form.description} onChange={update("description")} maxLength={5000} rows={4} />}
        </FormField>
        <FormField label="Course" error={errors.courseId} hint={!form.courseId ? "Without a course, students of all your courses can see it." : undefined}>
          {props => (
            <Select {...props} value={form.courseId} onChange={update("courseId")}>
              <option value="">All my students (no course)</option>
              {courses.map(course => <option key={course.id} value={course.id}>{course.code}: {course.title}</option>)}
            </Select>
          )}
        </FormField>
        <FormField label="Due date" error={errors.dueDate}>
          {props => <Input {...props} type="datetime-local" value={form.dueDate} onChange={update("dueDate")} required />}
        </FormField>
        <FormField label="Maximum marks" error={errors.maxMarks}>
          {props => <Input {...props} type="number" min={1} max={1000} value={form.maxMarks} onChange={update("maxMarks")} required />}
        </FormField>
        <label className="flex items-center gap-2.5 self-end pb-2.5 text-[13px]">
          <input type="checkbox" checked={form.allowLateSubmissions} onChange={update("allowLateSubmissions")} className="size-4 accent-brand-600" />
          Accept late submissions
        </label>
        {save.error && <Alert tone="danger" className="sm:col-span-2">{save.error}</Alert>}
      </form>
    </Dialog>
  );
}
