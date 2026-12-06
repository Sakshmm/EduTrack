import { useState } from "react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { Alert, Button, Dialog, FormField, Input, Select, Textarea } from "../../components/ui";

export function CourseFormDialog({ course, departments, onClose, onSaved }) {
  const editing = Boolean(course);
  const [form, setForm] = useState({
    code: course?.code ?? "",
    title: course?.title ?? "",
    description: course?.description ?? "",
    departmentId: course?.department?._id ?? course?.departmentId ?? departments[0]?.id ?? "",
    teacherIds: (course?.teachers ?? []).map(teacher => String(teacher._id ?? teacher.id)),
    credits: String(course?.credits ?? 3),
    semester: course?.semester ?? "",
    isActive: course?.isActive ?? true
  });

  const { data: teachers } = useFetch(
    signal => api.get("/admin/users", { signal, params: { role: "teacher", status: "active", limit: 100 } })
      .then(response => response.data.users),
    []
  );

  const save = useAsyncAction(async () => {
    const body = { ...form, credits: Number(form.credits) };
    if (!editing) delete body.isActive;
    const { data } = editing ? await api.patch(`/courses/${course.id}`, body) : await api.post("/courses", body);
    onSaved(data.message);
  });

  const update = field => event => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm(previous => ({ ...previous, [field]: value }));
  };
  const toggleTeacher = id => setForm(previous => ({
    ...previous,
    teacherIds: previous.teacherIds.includes(id) ? previous.teacherIds.filter(item => item !== id) : [...previous.teacherIds, id]
  }));
  const errors = save.fieldErrors;

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={editing ? `Edit ${course.code}` : "New course"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="course-form" loading={save.pending}>Save course</Button>
        </>
      }
    >
      <form id="course-form" className="grid gap-4 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); save.run(); }}>
        <FormField label="Course code" error={errors.code}>
          {props => <Input {...props} value={form.code} onChange={update("code")} maxLength={20} required />}
        </FormField>
        <FormField label="Department" error={errors.departmentId}>
          {props => (
            <Select {...props} value={form.departmentId} onChange={update("departmentId")} required>
              <option value="" disabled>Choose a department</option>
              {departments.map(department => <option key={department.id} value={department.id}>{department.name}</option>)}
            </Select>
          )}
        </FormField>
        <FormField label="Title" error={errors.title} className="sm:col-span-2">
          {props => <Input {...props} value={form.title} onChange={update("title")} maxLength={160} required />}
        </FormField>
        <FormField label="Description" error={errors.description} className="sm:col-span-2">
          {props => <Textarea {...props} value={form.description} onChange={update("description")} maxLength={2000} />}
        </FormField>
        <FormField label="Credits" error={errors.credits}>
          {props => <Input {...props} type="number" min={0} max={30} value={form.credits} onChange={update("credits")} />}
        </FormField>
        <FormField label="Semester" error={errors.semester}>
          {props => <Input {...props} value={form.semester} onChange={update("semester")} maxLength={40} placeholder="e.g. Semester 5" />}
        </FormField>

        <fieldset className="sm:col-span-2">
          <legend className="mb-1.5 text-[13px] font-medium">Teachers</legend>
          <div className="max-h-44 overflow-y-auto rounded-lg border border-line">
            {(teachers ?? []).length ? teachers.map(teacher => (
              <label key={teacher.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-[13px] hover:bg-subtle">
                <input
                  type="checkbox"
                  checked={form.teacherIds.includes(String(teacher.id))}
                  onChange={() => toggleTeacher(String(teacher.id))}
                  className="size-4 accent-brand-600"
                />
                {teacher.name} <span className="text-fg-subtle">{teacher.email}</span>
              </label>
            )) : <p className="px-3 py-4 text-center text-[13px] text-fg-subtle">No active teacher accounts yet.</p>}
          </div>
          {errors.teacherIds && <p className="mt-1 text-xs text-danger-700">{errors.teacherIds}</p>}
        </fieldset>

        {editing && (
          <label className="flex items-center gap-2.5 text-[13px] sm:col-span-2">
            <input type="checkbox" checked={form.isActive} onChange={update("isActive")} className="size-4 accent-brand-600" />
            Course is active (inactive courses are hidden from course lists)
          </label>
        )}
        {save.error && <Alert tone="danger" className="sm:col-span-2">{save.error}</Alert>}
      </form>
    </Dialog>
  );
}
