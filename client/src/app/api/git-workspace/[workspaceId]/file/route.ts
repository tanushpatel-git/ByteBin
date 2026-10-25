import { NextRequest, NextResponse } from "next/server";
import { resolveAccessTokenUser, serverError, unauthorized } from "@/server/auth/request";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const user = await resolveAccessTokenUser(req);
    if (!user) return unauthorized();
    const { workspaceId } = await params;

    const searchParams = req.nextUrl.searchParams;
    const path = searchParams.get("path") || "";

    const mockFiles: Record<string, string> = {
      "README.md": "# Example App\n\nThis is an example application.",
      "package.json": '{\n  "name": "example-app",\n  "version": "1.0.0",\n  "dependencies": {}\n}',
      "src/index.js": "console.log('Hello World');",
      "src/components/App.jsx": "function App() {\n  return <div>Hello</div>;\n}",
    };

    return NextResponse.json({ 
      success: true, 
      content: mockFiles[path] || "// File not found in mock"
    });
  } catch (error) {
    return serverError(error);
  }
}
