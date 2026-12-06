import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ClipboardCheck, Download, ScanSearch } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { formatDateTime } from "../../lib/format";
import {
  Alert, Badge, Button, Card, CardHeader, EmptyState, Input, PageHeader, Select, Skeleton, Table, TBody, Td, Textarea, Th, THead
} from "../../components/ui";

const STATUS_TONE = { Submitted: "brand", Late: "warning", Reviewed: "success" };

function DownloadLinks({ submission }) {
  if (!submission.hasFile) return <span className="text-xs text-fg-subtle">No file</span>;
  const versions = [...submission.history, { attempt: submission.attempt, fileName: submission.fileName }];
  return (
    <ul className="space-y-0.5">
      {versions.map(version => (
        <li key={version.attempt}>
          <a
            href={`/api/submissions/${submission.id}/download?attempt=${version.attempt}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800"
          >
            <Download className="size-3.5" aria-hidden="true" />
            {versions.length > 1 ? `v${version.attempt}: ` : ""}{version.fileName}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Score + feedback editor for one submission. */
function GradeRow({ submission, maxMarks, onSaved }) {
  const [score, setScore] = useState(submission.grade ? String(submission.grade.score) : "");
  const [feedback, setFeedback] = useState(submission.feedback || "");
  const [saved, setSaved] = useState(false);

  const save = useAsyncAction(async () => {
    await api.patch(`/submissions/${submission.id}/grade`, { score: Number(score), feedback });
    setSaved(true);
    onSaved();
  });

  return (
    <tr className="align-top">
      <Td>
        <p className="font-medium">{submission.studentName}</p>
        <p className="text-xs text-fg-subtle">{submission.studentEmail}</p>
      </Td>
      <Td>
        <Badge tone={STATUS_TONE[submission.status]}>{submission.status}</Badge>
        <p className="mt-1 text-xs text-fg-subtle">{formatDateTime(submission.submittedAt)}</p>
        {submission.attempt > 1 && <p className="text-xs text-fg-subtle">Attempt {submission.attempt}</p>}
      </Td>
      <Td><DownloadLinks submission={submission} /></Td>
      <Td className="w-[38%]">
        <form className="space-y-2" onSubmit={event => { event.preventDefault(); setSaved(false); save.run(); }}>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={0}
              max={maxMarks}
              step="0.5"
              value={score}
              onChange={event => { setSaved(false); setScore(event.target.value); }}
              aria-label={`Score for ${submission.studentName}`}
              className="h-9 w-24"
              required
            />
            <span className="text-[13px] text-fg-subtle">/ {maxMarks}</span>
            <Button type="submit" size="sm" loading={save.pending} className="ml-auto">
              {submission.grade ? "Update grade" : "Save grade"}
            </Button>
          </div>
          <Textarea
            value={feedback}
            onChange={event => { setSaved(false); setFeedback(event.target.value); }}
            aria-label={`Feedback for ${submission.studentName}`}
            placeholder="Feedback for the student (optional)"
            maxLength={2000}
            className="min-h-16"
          />
          {save.error && <p role="alert" className="text-xs text-danger-700">{save.error}</p>}
          {saved && <p className="text-xs text-success-700">Saved. The student has been notified.</p>}
        </form>
      </Td>
    </tr>
  );
}

function SimilarityPanel({ assignmentId }) {
  const check = useAsyncAction(() => api.get(`/assignments/${assignmentId}/similarity`).then(response => response.data));
  const [result, setResult] = useState(null);

  return (
    <Card>
      <CardHeader
        title="Similarity check"
        description="Compares the text of every pair of submitted files."
        actions={<Button variant="secondary" icon={ScanSearch} loading={check.pending} onClick={async () => setResult(await check.run())}>Run check</Button>}
      />
      {check.error && <Alert tone="danger" className="m-5">{check.error}</Alert>}
      {result && (
        <>
          <p className="border-b border-line px-5 py-3 text-xs text-fg-subtle">
            Method: {result.method}
          </p>
          {result.comparisons.length ? (
            <Table minWidth={480}>
              <THead><Th>Student</Th><Th>Student</Th><Th className="text-right">Overlap</Th></THead>
              <TBody>
                {result.comparisons.map(pair => (
                  <tr key={`${pair.studentOne.id}-${pair.studentTwo.id}`}>
                    <Td>{pair.studentOne.name}</Td>
                    <Td>{pair.studentTwo.name}</Td>
                    <Td className="text-right">
                      <Badge tone={pair.level === "High" ? "danger" : pair.level === "Medium" ? "warning" : "neutral"}>
                        {pair.similarityPercentage}% · {pair.level}
                      </Badge>
                    </Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          ) : (
            <p className="px-5 py-6 text-center text-[13px] text-fg-subtle">At least two submissions with readable text are needed.</p>
          )}
        </>
      )}
    </Card>
  );
}

export default function GradingPage() {
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("assignment") || "";

  const { data: assignments } = useFetch(
    signal => api.get("/assignments", { signal, params: { sort: "-dueDate" } }).then(response => response.data.assignments),
    []
  );
  const { data, loading, error, reload } = useFetch(
    signal => selectedId
      ? api.get(`/assignments/${selectedId}/submissions`, { signal }).then(response => response.data)
      : Promise.resolve(null),
    [selectedId]
  );

  return (
    <>
      <PageHeader
        title="Grading"
        description="Review submissions, download files, and record marks and feedback."
        actions={
          <Select
            aria-label="Assignment"
            value={selectedId}
            onChange={event => setParams(event.target.value ? { assignment: event.target.value } : {})}
            className="sm:w-80"
          >
            <option value="">Choose an assignment…</option>
            {(assignments ?? []).map(item => (
              <option key={item.id} value={item.id}>{item.course ? `${item.course.code}: ` : ""}{item.title}</option>
            ))}
          </Select>
        }
      />

      {!selectedId ? (
        <Card><EmptyState icon={ClipboardCheck} title="Choose an assignment" description="Its submissions will appear here." /></Card>
      ) : error ? (
        <Alert tone="danger">{error}</Alert>
      ) : loading && !data ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader
              title={data.assignment.title}
              description={`Due ${formatDateTime(data.assignment.dueDate)} · ${data.submissions.length} submission(s) · out of ${data.assignment.maxMarks}`}
              actions={data.submissions.length > 0 && (
                <a href={`/api/assignments/${data.assignment.id}/grades.csv`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-xs font-medium shadow-card hover:bg-subtle">
                  <Download className="size-3.5" aria-hidden="true" /> Export grades (CSV)
                </a>
              )}
            />
            {data.submissions.length ? (
              <Table minWidth={900}>
                <THead><Th>Student</Th><Th>Status</Th><Th>Files</Th><Th>Grade & feedback</Th></THead>
                <TBody>
                  {data.submissions.map(submission => (
                    <GradeRow key={submission.id} submission={submission} maxMarks={data.assignment.maxMarks} onSaved={reload} />
                  ))}
                </TBody>
              </Table>
            ) : (
              <EmptyState icon={ClipboardCheck} title="No submissions yet" />
            )}
          </Card>
          <SimilarityPanel key={selectedId} assignmentId={selectedId} />
        </div>
      )}
    </>
  );
}
