import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, FileUp, History } from "lucide-react";
import { api, getErrorMessage } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { formatDateTime, formatRelative } from "../../lib/format";
import { Alert, Badge, Button, Card, CardBody, CardHeader, PageHeader, PageSpinner, ProgressBar } from "../../components/ui";

const ACCEPT = ".pdf,.docx,.txt";
const MAX_MB = 10;
const MAX_ATTEMPTS = 5;

/**
 * File picker + upload with a live progress bar (Axios onUploadProgress).
 * `url` is the first-submission or the resubmission endpoint.
 */
function UploadForm({ url, label, onUploaded }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");

  function choose(event) {
    const picked = event.target.files?.[0] ?? null;
    setError("");
    if (picked && picked.size > MAX_MB * 1024 * 1024) {
      setError(`The file is larger than ${MAX_MB} MB.`);
      event.target.value = "";
      return;
    }
    setFile(picked);
  }

  async function upload(event) {
    event.preventDefault();
    if (!file) return;
    const body = new FormData();
    body.append("assignmentFile", file);
    setError("");
    setProgress(0);
    try {
      const { data } = await api.post(url, body, {
        onUploadProgress: ({ loaded, total }) => setProgress(total ? Math.round((loaded / total) * 100) : 0),
        timeout: 120_000
      });
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      onUploaded(data.message);
    } catch (uploadError) {
      setError(getErrorMessage(uploadError, "Upload failed."));
    } finally {
      setProgress(null);
    }
  }

  return (
    <form onSubmit={upload} className="space-y-3">
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-line-strong bg-subtle/50 px-4 py-6 text-center hover:border-brand-400">
        <FileUp className="size-5 text-fg-subtle" aria-hidden="true" />
        <span className="text-[13px] font-medium">{file ? file.name : "Choose a file"}</span>
        <span className="text-xs text-fg-subtle">PDF, DOCX or TXT · up to {MAX_MB} MB</span>
        <input ref={inputRef} type="file" accept={ACCEPT} onChange={choose} className="sr-only" aria-label="Assignment file" />
      </label>
      {progress !== null && (
        <div>
          <ProgressBar value={progress} label="Upload progress" />
          <p className="mt-1 text-xs text-fg-subtle">Uploading… {progress}%</p>
        </div>
      )}
      {error && <Alert tone="danger">{error}</Alert>}
      <Button type="submit" icon={FileUp} disabled={!file} loading={progress !== null} className="w-full">{label}</Button>
    </form>
  );
}

export default function AssignmentDetailPage() {
  const { assignmentId } = useParams();
  const [notice, setNotice] = useState("");
  const { data: assignment, loading, error, reload } = useFetch(
    signal => api.get(`/assignments/${assignmentId}`, { signal }).then(response => response.data.assignment),
    [assignmentId]
  );

  const back = (
    <Link to="/student/assignments" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-fg-subtle hover:text-fg">
      <ArrowLeft className="size-4" aria-hidden="true" /> All assignments
    </Link>
  );

  if (loading && !assignment) return <PageSpinner label="Loading assignment" />;
  if (error) return <>{back}<Alert tone="danger" title="Could not open this assignment">{error}</Alert></>;

  const mine = assignment.mySubmission;
  const locked = mine && (mine.status === "Reviewed" || mine.grade);
  const closed = assignment.isOverdue && assignment.allowLateSubmissions === false;
  const uploaded = message => { setNotice(message); reload(); };

  return (
    <>
      {back}
      <PageHeader
        title={assignment.title}
        description={[assignment.course && `${assignment.course.code}: ${assignment.course.title}`, assignment.teacher?.name].filter(Boolean).join(" · ")}
      />
      {notice && <Alert tone="success" className="mb-6">{notice}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card>
          <CardHeader title="Instructions" />
          <CardBody>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-fg-muted">{assignment.description || "No description provided."}</p>
            <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-4 text-[13px]">
              <div>
                <dt className="text-fg-subtle">Due</dt>
                <dd className="font-medium">{formatDateTime(assignment.dueDate)}</dd>
                <dd className={assignment.isOverdue ? "text-danger-700" : "text-fg-subtle"}>{formatRelative(assignment.dueDate)}</dd>
              </div>
              <div>
                <dt className="text-fg-subtle">Maximum marks</dt>
                <dd className="font-medium">{assignment.maxMarks}</dd>
                <dd className="text-fg-subtle">{assignment.allowLateSubmissions ? "Late work accepted" : "No late submissions"}</dd>
              </div>
            </dl>
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Your submission" />
            <CardBody className="space-y-4">
              {mine ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={mine.status === "Late" ? "warning" : mine.status === "Reviewed" ? "success" : "brand"}>{mine.status}</Badge>
                    <span className="text-xs text-fg-subtle">Attempt {mine.attempt} · {formatRelative(mine.submittedAt)}</span>
                  </div>
                  {mine.grade && (
                    <div className="rounded-lg border border-line bg-subtle/50 p-3">
                      <p className="text-xs text-fg-subtle">Grade</p>
                      <p className="text-xl font-semibold tabular-nums">
                        {mine.grade.score}<span className="text-sm text-fg-subtle"> / {mine.grade.maxScore}</span>
                        <span className="ml-2 text-sm font-medium text-brand-700">{mine.grade.percentage}%</span>
                      </p>
                    </div>
                  )}
                  {mine.feedback && (
                    <div>
                      <p className="text-xs font-medium text-fg-subtle">Teacher feedback</p>
                      <p className="mt-1 text-[13px] whitespace-pre-wrap">{mine.feedback}</p>
                    </div>
                  )}
                  {mine.hasFile && (
                    <a href={`/api/submissions/${mine.id}/download`} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-700 hover:text-brand-800">
                      <Download className="size-4" aria-hidden="true" /> {mine.fileName}
                    </a>
                  )}
                  {locked ? (
                    <p className="text-xs text-fg-subtle">Your teacher has reviewed this work, so it can no longer be changed.</p>
                  ) : closed ? (
                    <p className="text-xs text-fg-subtle">The deadline has passed and this assignment does not accept late work.</p>
                  ) : mine.attempt >= MAX_ATTEMPTS ? (
                    <p className="text-xs text-fg-subtle">You have used all {MAX_ATTEMPTS} attempts.</p>
                  ) : (
                    <div className="border-t border-line pt-4">
                      <p className="mb-2 text-[13px] font-medium">Submit a new version</p>
                      <UploadForm url={`/submissions/${mine.id}/resubmit`} label="Upload new version" onUploaded={uploaded} />
                    </div>
                  )}
                </>
              ) : closed ? (
                <Alert tone="warning">The deadline has passed and this assignment does not accept late submissions.</Alert>
              ) : (
                <>
                  {assignment.isOverdue && <Alert tone="warning">The deadline has passed. Your work will be marked late.</Alert>}
                  <UploadForm url={`/assignments/${assignment.id}/upload`} label="Submit assignment" onUploaded={uploaded} />
                </>
              )}
            </CardBody>
          </Card>

          {mine?.history.length > 0 && (
            <Card>
              <CardHeader title="Earlier versions" />
              <ul className="divide-y divide-line">
                {mine.history.map(version => (
                  <li key={version.attempt} className="flex items-center justify-between gap-3 px-5 py-3 text-[13px]">
                    <span className="inline-flex items-center gap-2">
                      <History className="size-4 text-fg-subtle" aria-hidden="true" />
                      v{version.attempt} · {formatDateTime(version.submittedAt)}
                    </span>
                    <a href={`/api/submissions/${mine.id}/download?attempt=${version.attempt}`} className="font-medium text-brand-700 hover:text-brand-800">
                      Download
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
