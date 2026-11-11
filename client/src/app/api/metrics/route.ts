import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const startedAt = Date.now();

function metric(name: string, help: string, type: string, value: number) {
  return `# HELP ${name} ${help}\n# TYPE ${name} ${type}\n${name} ${value}`;
}

export async function GET(request: NextRequest) {
  const token = process.env.METRICS_BEARER_TOKEN;
  if (token && request.headers.get("authorization") !== `Bearer ${token}`) {
    return new NextResponse("Unauthorized\n", { status: 401 });
  }

  const memory = process.memoryUsage();
  const body = [
    `# HELP bytebin_service_info Identity of this ByteBin service process.\n# TYPE bytebin_service_info gauge\nbytebin_service_info{service="client",version="${process.version}"} 1`,
    metric("process_uptime_seconds", "Process uptime in seconds.", "gauge", process.uptime()),
    metric("process_resident_memory_bytes", "Resident memory size in bytes.", "gauge", memory.rss),
    metric("nodejs_heap_used_bytes", "Used V8 heap in bytes.", "gauge", memory.heapUsed),
    metric("nodejs_heap_total_bytes", "Total V8 heap in bytes.", "gauge", memory.heapTotal),
    metric("bytebin_client_process_age_seconds", "Elapsed time since the Next.js metrics module loaded.", "gauge", (Date.now() - startedAt) / 1000),
  ].join("\n");

  return new NextResponse(`${body}\n`, {
    headers: { "content-type": "text/plain; version=0.0.4; charset=utf-8", "cache-control": "no-store" },
  });
}
