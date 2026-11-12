"use strict";

const { monitorEventLoopDelay } = require("node:perf_hooks");
const { installFileLogging } = require("./logger");
if (process.env.VERCEL) process.env.LOG_TO_FILE ||= "false";

const DEFAULT_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];

function escapeLabel(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/"/g, '\\"');
}

function labelsToString(labels) {
  const entries = Object.entries(labels || {});
  return entries.length ? `{${entries.map(([key, value]) => `${key}="${escapeLabel(value)}"`).join(",")}}` : "";
}

function createMetrics(service) {
  installFileLogging(service);
  const counters = new Map();
  const gauges = new Map();
  const histograms = new Map();
  const eventLoop = monitorEventLoopDelay({ resolution: 20 });
  eventLoop.enable();

  function counter(name, help, labels = {}) {
    const key = `${name}|${labelsToString(labels)}`;
    const current = counters.get(key);
    if (current) current.value += 1;
    else counters.set(key, { name, help, labels, value: 1 });
  }

  function observe(name, help, value, labels = {}, buckets = DEFAULT_BUCKETS) {
    const key = `${name}|${labelsToString(labels)}`;
    let item = histograms.get(key);
    if (!item) {
      item = { name, help, labels, buckets, count: 0, sum: 0, values: new Array(buckets.length).fill(0) };
      histograms.set(key, item);
    }
    item.count += 1;
    item.sum += value;
    item.buckets.forEach((bucket, index) => { if (value <= bucket) item.values[index] += 1; });
  }

  function render() {
    const lines = [];
    const write = (name, help, type, samples) => {
      lines.push(`# HELP ${name} ${help}`, `# TYPE ${name} ${type}`, ...samples);
    };

    write("bytebin_service_info", "Identity of this ByteBin service process.", "gauge", [`bytebin_service_info{service="${escapeLabel(service)}",version="${escapeLabel(process.version)}"} 1`]);
    const memory = process.memoryUsage();
    write("process_resident_memory_bytes", "Resident memory size in bytes.", "gauge", [`process_resident_memory_bytes ${memory.rss}`]);
    write("nodejs_heap_used_bytes", "Used V8 heap in bytes.", "gauge", [`nodejs_heap_used_bytes ${memory.heapUsed}`]);
    write("nodejs_heap_total_bytes", "Total V8 heap in bytes.", "gauge", [`nodejs_heap_total_bytes ${memory.heapTotal}`]);
    write("process_uptime_seconds", "Process uptime in seconds.", "gauge", [`process_uptime_seconds ${process.uptime()}`]);
    write("nodejs_eventloop_lag_seconds", "Approximate event loop delay in seconds.", "gauge", [`nodejs_eventloop_lag_seconds ${Number.isFinite(eventLoop.mean) ? eventLoop.mean / 1e9 : 0}`]);
    const cpu = process.cpuUsage();
    write("nodejs_cpu_seconds_total", "CPU time consumed by this process in seconds.", "counter", [`nodejs_cpu_seconds_total ${(cpu.user + cpu.system) / 1e6}`]);

    const counterSamples = new Map();
    for (const item of counters.values()) {
      if (!counterSamples.has(item.name)) counterSamples.set(item.name, { help: item.help, samples: [] });
      counterSamples.get(item.name).samples.push(`${item.name}${labelsToString(item.labels)} ${item.value}`);
    }
    for (const [name, item] of counterSamples) write(name, item.help, "counter", item.samples);

    const gaugeSamples = new Map();
    for (const item of gauges.values()) {
      if (!gaugeSamples.has(item.name)) gaugeSamples.set(item.name, { help: item.help, samples: [] });
      gaugeSamples.get(item.name).samples.push(`${item.name}${labelsToString(item.labels)} ${item.value}`);
    }
    for (const [name, item] of gaugeSamples) write(name, item.help, "gauge", item.samples);

    const histogramSamples = new Map();
    for (const item of histograms.values()) {
      if (!histogramSamples.has(item.name)) histogramSamples.set(item.name, { help: item.help, samples: [] });
      const samples = histogramSamples.get(item.name).samples;
      item.buckets.forEach((bucket, index) => samples.push(`${item.name}_bucket${labelsToString({ ...item.labels, le: bucket })} ${item.values[index]}`));
      samples.push(`${item.name}_bucket${labelsToString({ ...item.labels, le: "+Inf" })} ${item.count}`);
      samples.push(`${item.name}_sum${labelsToString(item.labels)} ${item.sum}`);
      samples.push(`${item.name}_count${labelsToString(item.labels)} ${item.count}`);
    }
    for (const [name, item] of histogramSamples) write(name, item.help, "histogram", item.samples);
    return `${lines.join("\n")}\n`;
  }

  function handleRequest(req, res) {
    const token = process.env.METRICS_BEARER_TOKEN;
    if (token && req.headers.authorization !== `Bearer ${token}`) {
      res.writeHead(401, { "content-type": "text/plain; charset=utf-8" });
      res.end("Unauthorized\n");
      return;
    }
    res.writeHead(200, { "content-type": "text/plain; version=0.0.4; charset=utf-8" });
    res.end(render());
  }

  function middleware(req, res, next) {
    if (req.path === "/metrics") return handleRequest(req, res);
    if (req.path === "/healthz" || req.path === "/readyz") return next();
    const started = process.hrtime.bigint();
    gauges.set("bytebin_http_requests_active", { name: "bytebin_http_requests_active", help: "HTTP requests currently being handled.", labels: {}, value: (gauges.get("bytebin_http_requests_active")?.value || 0) + 1 });
    res.on("finish", () => {
      const active = gauges.get("bytebin_http_requests_active");
      if (active) active.value = Math.max(0, active.value - 1);
      // Use Express's route template; never put raw request paths, ids, or user data into labels.
      const route = typeof req.route?.path === "string" ? req.route.path : "unmatched";
      const labels = { method: req.method, route, status: String(res.statusCode) };
      counter("bytebin_http_requests_total", "Total HTTP requests completed.", labels);
      observe("bytebin_http_request_duration_seconds", "HTTP request duration in seconds.", Number(process.hrtime.bigint() - started) / 1e9, labels);
    });
    next();
  }

  function attach(app) {
    app.use(middleware);
    app.get("/healthz", (_req, res) => res.json({ success: true, service, status: "alive" }));
    app.get("/readyz", (_req, res) => res.json({ success: true, service, status: "ready" }));
  }

  return { attach, counter, observe, setGauge: (name, help, value, labels = {}) => gauges.set(`${name}|${labelsToString(labels)}`, { name, help, labels, value }), handleRequest, render };
}

module.exports = { createMetrics };
