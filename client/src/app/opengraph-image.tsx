import { ImageResponse } from "next/og";

export const alt = "ByteBin — a developer workspace for code, AI, and projects";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        color: "#292822",
        background: "radial-gradient(circle at 78% 22%, #e7d5ad 0, transparent 32%), #f5edd9",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 26, fontWeight: 800, letterSpacing: 2 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 54,
            height: 54,
            borderRadius: 16,
            border: "3px solid #292822",
            background: "#df8175",
            fontSize: 28,
          }}
        >
          &lt;/&gt;
        </div>
        BYTEBIN
      </div>
      <div style={{ display: "flex", flexDirection: "column", maxWidth: 920 }}>
        <div style={{ color: "#68806d", fontSize: 20, fontWeight: 700, letterSpacing: 5, textTransform: "uppercase" }}>
          A workspace for building
        </div>
        <div style={{ marginTop: 18, fontSize: 76, lineHeight: 1.04, fontWeight: 700, letterSpacing: -4 }}>Build with context.</div>
        <div style={{ marginTop: 20, color: "#68665b", fontSize: 27, lineHeight: 1.4 }}>
          Your repositories, AI tools, and project work together.
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, color: "#9a645c", fontSize: 18, fontWeight: 700, letterSpacing: 3 }}>
        CODE · AI · COLLABORATION
      </div>
    </div>,
    { ...size },
  );
}
