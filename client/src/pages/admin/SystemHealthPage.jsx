import { useState } from "react";
import { Activity, Cpu, Database, HardDrive, Play, RefreshCw, Server } from "lucide-react";
import { api } from "../../lib/api";
import { useFetch } from "../../hooks/useFetch";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { Alert, Badge, Button, Card, CardBody, CardHeader, PageHeader, PageSpinner, StatCard } from "../../components/ui";

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-[13px]">
      <dt className="text-fg-subtle">{label}</dt>
      <dd className="text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}

const duration = seconds => {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return [d && `${d}d`, (d || h) && `${h}h`, `${m}m`].filter(Boolean).join(" ");
};

export default function SystemHealthPage() {
  const { data, loading, error, reload } = useFetch(signal => api.get("/admin/system", { signal }).then(response => response.data), []);
  const [order, setOrder] = useState(null);
  const demo = useAsyncAction(async () => setOrder((await api.get("/admin/system/event-loop-demo")).data.order));

  if (loading && !data) return <PageSpinner label="Loading system status" />;
  if (error && !data) return <Alert tone="danger">{error}</Alert>;
  const { runtime, database, cache } = data;

  return (
    <>
      <PageHeader title="System health" description="Live status of the API process, database and cache."
        actions={<Button variant="secondary" icon={RefreshCw} onClick={reload} disabled={loading}>Refresh</Button>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Uptime" icon={Server} value={duration(runtime.uptimeSeconds)} hint={`PID ${runtime.pid} · ${runtime.environment}`} />
        <StatCard label="Event-loop delay (p99)" icon={Activity} value={`${runtime.eventLoopDelayMs.p99} ms`} hint={`mean ${runtime.eventLoopDelayMs.mean} ms · utilisation ${runtime.eventLoopUtilization}%`} />
        <StatCard label="Heap used" icon={Cpu} value={`${runtime.memoryMb.heapUsed} MB`} hint={`RSS ${runtime.memoryMb.rss} MB`} />
        <StatCard label="Database" icon={Database} value={database.state === "connected" ? `${database.pingMs} ms` : database.state} hint={`ping · ${database.name}`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Node.js runtime" description="From the process, os and perf_hooks globals" />
          <CardBody>
            <dl className="divide-y divide-line">
              <Row label="Node.js / V8">{runtime.node} / {runtime.v8}</Row>
              <Row label="Platform">{runtime.platform}</Row>
              <Row label="CPU time (user / system)">{runtime.cpuMs.user} / {runtime.cpuMs.system} ms</Row>
              <Row label="Heap (used / total)">{runtime.memoryMb.heapUsed} / {runtime.memoryMb.heapTotal} MB</Row>
              <Row label="Active resources">{Object.entries(runtime.activeResources).map(([type, count]) => `${type} ×${count}`).join(", ") || "—"}</Row>
              <Row label="Host">{runtime.host.hostname} · {runtime.host.cpus} CPUs</Row>
              <Row label="Host memory (free / total)">{runtime.host.freeMemoryMb} / {runtime.host.totalMemoryMb} MB</Row>
              <Row label="Cache"><Badge tone={cache.enabled ? "success" : "neutral"}>{cache.backend}{cache.enabled ? ` · ${cache.ttlSeconds}s TTL` : " · disabled"}</Badge></Row>
            </dl>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Event-loop experiment" description="Schedules a timer, setImmediate, a promise and process.nextTick, then reports the order they actually ran"
            actions={<Button size="sm" icon={Play} loading={demo.pending} onClick={demo.run}>Run</Button>} />
          <CardBody>
            {order ? (
              <ol className="space-y-2">
                {order.map((step, index) => (
                  <li key={step} className="flex items-center gap-3 text-[13px]">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy-900 text-xs font-semibold text-white">{index + 1}</span>
                    <code className="text-fg">{step}</code>
                  </li>
                ))}
              </ol>
            ) : <p className="text-[13px] text-fg-subtle">Run the experiment to see how Node.js orders synchronous code, the next-tick queue, promise microtasks, timers and the check phase.</p>}
            {demo.error && <Alert tone="danger" className="mt-3">{demo.error}</Alert>}
            <p className="mt-4 flex items-center gap-1.5 text-xs text-fg-subtle"><HardDrive className="size-3.5" /> Runs on the live server process; takes a few milliseconds.</p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
