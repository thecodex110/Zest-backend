import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 84px",
          background: "#F4F5F6",
          color: "#17181A",
          fontFamily: "sans-serif",
          borderTop: "8px solid #FFD426",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 12,
                background: "#FFD426",
                border: "2px solid #F2C313",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                <rect x="3.5" y="4.5" width="9" height="6.5" rx="1.75" stroke="#17181A" strokeWidth="1.9" />
                <rect x="11.5" y="13" width="9" height="6.5" rx="1.75" stroke="#17181A" strokeWidth="1.9" />
                <path d="M12.5 7.75H16.5L7.5 16.25H11.5" stroke="#17181A" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <span style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-0.04em" }}>
              {BRAND.name}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              background: "#17181A",
              borderRadius: 9999,
              padding: "10px 20px",
              fontSize: 19,
              fontWeight: 600,
              color: "#FFD426",
            }}
          >
            <span>WhatsApp workspace for sales teams</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22, maxWidth: 960 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 70,
              fontWeight: 700,
              lineHeight: 1.04,
              letterSpacing: "-0.04em",
              color: "#17181A",
            }}
          >
            <span>More customers.</span>
            <span>Less busywork.</span>
          </div>
          <div style={{ fontSize: 26, lineHeight: 1.4, color: "#62666D" }}>
            Manage WhatsApp messages, organize customers, track sales, and follow up automatically
            — all from one simple workspace.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "2px solid #DADCE0",
            paddingTop: 26,
            fontSize: 21,
            color: "#62666D",
          }}
        >
          <span>Messages · Customers · Sales · Follow-ups</span>
          <span
            style={{
              background: "#FFF5CC",
              border: "1px solid #F2C313",
              color: "#17181A",
              padding: "8px 18px",
              borderRadius: 9999,
              fontWeight: 700,
            }}
          >
            Plans from ₹499/mo · No Zest markup
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
