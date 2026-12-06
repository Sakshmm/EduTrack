import { useState } from "react";
import { Bot, BookOpenText, CalendarClock, FileText, ListChecks, Sparkles } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { formatDateTime } from "../../lib/format";
import { cn } from "../../lib/cn";
import { Alert, Badge, Button, Card, CardBody, CardHeader, Input, PageHeader, Textarea } from "../../components/ui";

const TOOLS = [
  { id: "explain", label: "Explain a topic", icon: BookOpenText },
  { id: "quiz", label: "Practice quiz", icon: ListChecks },
  { id: "summarize", label: "Summarise notes", icon: FileText },
  { id: "plan", label: "Study plan", icon: CalendarClock }
];

const SUGGESTIONS = ["How does the event loop work?", "Explain JWT authentication", "What is a Mongoose populate?", "React hooks", "MongoDB aggregation"];

const ask = body => api.post("/copilot/ask", body).then(response => response.data);

function Explain() {
  const [question, setQuestion] = useState("");
  const action = useAsyncAction(ask);
  const [result, setResult] = useState(null);
  const run = async text => { setQuestion(text); setResult(await action.run({ mode: "explain", question: text })); };

  return (
    <div className="space-y-4">
      <form className="flex gap-2" onSubmit={event => { event.preventDefault(); run(question); }}>
        <Input aria-label="Your question" placeholder="Ask about a syllabus topic…" value={question} onChange={event => setQuestion(event.target.value)} />
        <Button type="submit" loading={action.pending} disabled={question.trim().length < 2}>Ask</Button>
      </form>
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map(text => (
          <button key={text} type="button" onClick={() => run(text)} className="rounded-full border border-line px-3 py-1 text-xs text-fg-muted hover:border-brand-300 hover:text-fg">
            {text}
          </button>
        ))}
      </div>
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {result && (
        result.answer.found ? (
          <div className="space-y-3 rounded-lg border border-line bg-subtle/40 p-4 animate-fade-in">
            <p className="text-sm font-semibold">{result.answer.topic}</p>
            <p className="text-[13px] leading-relaxed text-fg-muted">{result.answer.text}</p>
            {result.answer.example && <pre className="overflow-x-auto rounded-md bg-navy-900 p-3 text-xs text-navy-200"><code>{result.answer.example}</code></pre>}
          </div>
        ) : <Alert tone="info">{result.answer.text}</Alert>
      )}
    </div>
  );
}

function Quiz() {
  const [topic, setTopic] = useState("");
  const [quiz, setQuiz] = useState(null);
  const [picked, setPicked] = useState({});
  const action = useAsyncAction(ask);

  async function start(event) {
    event.preventDefault();
    const data = await action.run({ mode: "quiz", topic });
    setPicked({});
    setQuiz(data?.answer ?? null);
  }

  const answered = quiz?.questions?.filter(item => picked[item.id] !== undefined).length ?? 0;
  const correct = quiz?.questions?.filter(item => picked[item.id] === item.answer).length ?? 0;

  return (
    <div className="space-y-4">
      <form className="flex gap-2" onSubmit={start}>
        <Input aria-label="Quiz topic" placeholder="e.g. promises, REST, react hooks, indexes" value={topic} onChange={event => setTopic(event.target.value)} />
        <Button type="submit" loading={action.pending} disabled={topic.trim().length < 2}>Start quiz</Button>
      </form>
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {quiz && !quiz.found && <Alert tone="info">{quiz.text}</Alert>}
      {quiz?.found && (
        <div className="space-y-4">
          <p className="text-sm font-semibold">{quiz.topic}</p>
          {quiz.questions.map((item, number) => (
            <fieldset key={item.id} className="rounded-lg border border-line p-4">
              <legend className="px-1 text-[13px] font-medium">{number + 1}. {item.question}</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {item.options.map((option, index) => {
                  const chosen = picked[item.id];
                  const revealed = chosen !== undefined;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={revealed}
                      onClick={() => setPicked(previous => ({ ...previous, [item.id]: index }))}
                      className={cn(
                        "rounded-md border px-3 py-2 text-left text-[13px] transition-colors",
                        !revealed && "border-line hover:border-brand-300 hover:bg-subtle",
                        revealed && index === item.answer && "border-success-700/40 bg-success-50 text-success-700",
                        revealed && index === chosen && index !== item.answer && "border-danger-700/40 bg-danger-50 text-danger-700",
                        revealed && index !== chosen && index !== item.answer && "border-line text-fg-subtle"
                      )}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
          {answered === quiz.questions.length && (
            <Alert tone={correct === answered ? "success" : "info"} title={`You scored ${correct} / ${answered}`}>
              {correct === answered ? "Perfect. Try another topic." : "Review the explanation for this topic and try again."}
            </Alert>
          )}
        </div>
      )}
    </div>
  );
}

function Summarize() {
  const [text, setText] = useState("");
  const action = useAsyncAction(ask);
  const [result, setResult] = useState(null);

  return (
    <div className="space-y-4">
      <form className="space-y-3" onSubmit={async event => { event.preventDefault(); setResult(await action.run({ mode: "summarize", text })); }}>
        <Textarea aria-label="Notes to summarise" rows={8} value={text} onChange={event => setText(event.target.value)}
          placeholder="Paste lecture notes or a reading (at least a few sentences)…" maxLength={20000} />
        <div className="flex items-center justify-between">
          <span className="text-xs text-fg-subtle">{text.length.toLocaleString()} / 20,000 characters</span>
          <Button type="submit" loading={action.pending} disabled={text.trim().length < 40}>Summarise</Button>
        </div>
      </form>
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {result && (
        <div className="space-y-3 rounded-lg border border-line bg-subtle/40 p-4 animate-fade-in">
          <ul className="list-disc space-y-1.5 pl-5 text-[13px] text-fg-muted">
            {result.answer.sentences.map(sentence => <li key={sentence}>{sentence}</li>)}
          </ul>
          {result.answer.keywords?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">{result.answer.keywords.map(word => <Badge key={word}>{word}</Badge>)}</div>
          )}
          <p className="text-xs text-fg-subtle">{result.answer.method}</p>
        </div>
      )}
    </div>
  );
}

function Plan() {
  const [hours, setHours] = useState("3");
  const action = useAsyncAction(ask);
  const [result, setResult] = useState(null);

  return (
    <div className="space-y-4">
      <form className="flex items-end gap-2" onSubmit={async event => { event.preventDefault(); setResult(await action.run({ mode: "plan", hours: Number(hours) })); }}>
        <label className="text-[13px]">
          <span className="mb-1.5 block font-medium">Hours available today</span>
          <Input type="number" min={1} max={16} value={hours} onChange={event => setHours(event.target.value)} className="w-28" />
        </label>
        <Button type="submit" loading={action.pending}>Build plan</Button>
      </form>
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {result && (
        result.answer.plan.length ? (
          <ol className="divide-y divide-line rounded-lg border border-line animate-fade-in">
            {result.answer.plan.map((item, index) => (
              <li key={item.assignmentId} className="flex items-start justify-between gap-4 px-4 py-3">
                <div>
                  <p className="text-[13px] font-medium">{index + 1}. {item.title}</p>
                  <p className="text-xs text-fg-subtle">Due {formatDateTime(item.dueDate)} · {item.reason}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold tabular-nums">{item.recommendedHours} h</p>
                  <Badge tone={item.riskLevel === "High" ? "danger" : item.riskLevel === "Medium" ? "warning" : "neutral"}>{item.riskLevel}</Badge>
                </div>
              </li>
            ))}
          </ol>
        ) : <Alert tone="success">No pending assignments. Nothing to plan.</Alert>
      )}
    </div>
  );
}

export default function CopilotPage() {
  const [tool, setTool] = useState("explain");
  const { data: status } = useFetch(signal => api.get("/copilot/status", { signal }).then(response => response.data), []);
  const Tool = { explain: Explain, quiz: Quiz, summarize: Summarize, plan: Plan }[tool];

  return (
    <>
      <PageHeader title="Academic Copilot" description="Explanations, practice quizzes, note summaries and a study plan built from your real deadlines." />
      <Alert tone="info" title="Demo mode" className="mb-6">
        {status?.disclaimer ?? "Rule-based answers from a curated syllabus knowledge base. Not generated by an AI model."}
        {status && ` Your context: ${status.context.courses.map(course => course.code).join(", ") || "no courses yet"}, ${status.context.pendingAssignments} pending assignment(s).`}
      </Alert>

      <div className="grid gap-6 lg:grid-cols-[14rem_1fr]">
        <nav aria-label="Copilot tools" className="flex gap-1 overflow-x-auto lg:flex-col">
          {TOOLS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTool(id)}
              aria-current={tool === id ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors",
                tool === id ? "bg-surface text-fg shadow-card ring-1 ring-line" : "text-fg-subtle hover:bg-subtle hover:text-fg"
              )}
            >
              <Icon className={cn("size-4", tool === id ? "text-brand-600" : "")} aria-hidden="true" /> {label}
            </button>
          ))}
        </nav>
        <Card>
          <CardHeader title={TOOLS.find(item => item.id === tool).label}
            actions={<Badge tone="info"><Bot className="size-3" aria-hidden="true" /> Demo</Badge>} />
          <CardBody><Tool key={tool} /></CardBody>
        </Card>
      </div>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-fg-subtle">
        <Sparkles className="size-3.5" aria-hidden="true" /> A real AI provider can be plugged in on the server (COPILOT_PROVIDER) once an API key is available.
      </p>
    </>
  );
}
