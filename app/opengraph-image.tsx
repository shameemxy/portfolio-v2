import { ImageResponse } from "next/og";
import { site } from "@/lib/site";

export const alt = `${site.name}, ${site.role}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function ShareImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#050709", color: "#EEF2F0", padding: 72 }}>
        <svg width="64" height="64" viewBox="0 0 32 32">
          <path d="M27 5 H11 L5 11 V13 L11 19 H20 L21 20 L20 21 H9 L4 26 V27 H22 L28 21 V18 L22 12 H13 L12 11.5 L13 11 H21 Z" fill="#EEF2F0" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 108, letterSpacing: -4, lineHeight: 1 }}>{site.name}</div>
          <div style={{ display: "flex", fontSize: 40, color: "#8E9B95", marginTop: 28 }}>{site.role}</div>
          <div style={{ display: "flex", width: 1056, height: 3, background: "#2B343B", marginTop: 56 }}>
            <div style={{ display: "flex", width: 240, height: 3, background: "#7CFF6B" }} />
          </div>
        </div>
      </div>
    ),
    size,
  );
}
