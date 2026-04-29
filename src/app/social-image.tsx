import { ImageResponse } from "next/og";

const title = "Local Image Optimizer";
const description =
  "Private browser-based image compression and conversion for JPEG, PNG, WebP, and AVIF.";

function SocialCard() {
  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background:
          "linear-gradient(135deg, #06070f 0%, #0b1020 48%, #12142a 100%)",
        color: "#f4f7fb",
        position: "relative",
        overflow: "hidden",
        padding: 56,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 12% 18%, rgba(99,102,241,0.22), transparent 24%), radial-gradient(circle at 84% 22%, rgba(56,189,248,0.16), transparent 22%), radial-gradient(circle at 70% 86%, rgba(99,102,241,0.16), transparent 24%)",
        }}
      />

      <div
        style={{
          position: "relative",
          display: "flex",
          width: "100%",
          height: "100%",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                color: "#9bb0c9",
                fontSize: 22,
                fontWeight: 600,
                letterSpacing: 0,
              }}
            >
              <span
                style={{
                  display: "flex",
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  alignItems: "center",
                  justifyContent: "center",
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  color: "#dbe7ff",
                }}
              >
                L
              </span>
              Browser-only optimization
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div
                style={{
                  fontSize: 76,
                  lineHeight: 1,
                  fontWeight: 700,
                  letterSpacing: -2.5,
                  maxWidth: 1000,
                }}
              >
                {title}
              </div>
              <div
                style={{
                  fontSize: 28,
                  lineHeight: 1.35,
                  color: "#a9b6cb",
                  maxWidth: 980,
                }}
              >
                {description}
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              minWidth: 260,
              justifyContent: "flex-end",
              color: "#8ea2bf",
              fontSize: 20,
              fontWeight: 600,
            }}
          >
            Vercel ready
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 22,
            alignItems: "stretch",
          }}
        >
          <div
            style={{
              flex: 1.2,
              display: "flex",
              flexDirection: "column",
              gap: 24,
              padding: 28,
              borderRadius: 28,
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 999,
                  background: "#6366f1",
                }}
              />
              <div style={{ fontSize: 20, color: "#9eb1c8" }}>Drop ZIP or images</div>
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {["JPEG", "PNG", "WebP", "AVIF"].map((item) => (
                <div
                  key={item}
                  style={{
                    padding: "12px 16px",
                    borderRadius: 999,
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    color: "#dbe7ff",
                    fontSize: 18,
                  }}
                >
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              flex: 0.8,
              display: "flex",
              flexDirection: "column",
              gap: 18,
            }}
          >
            <div
              style={{
                flex: 1,
                borderRadius: 28,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
                padding: 28,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div style={{ color: "#8ea2bf", fontSize: 18, letterSpacing: 2 }}>PROGRESS</div>
              <div style={{ fontSize: 78, fontWeight: 700, lineHeight: 1 }}>0%</div>
              <div style={{ display: "flex", gap: 10 }}>
                {["Original", "Final", "Saved"].map((item) => (
                  <div
                    key={item}
                    style={{
                      flex: 1,
                      padding: 14,
                      borderRadius: 18,
                      background: "rgba(8,10,18,0.55)",
                      border: "1px solid rgba(255,255,255,0.06)",
                      color: "#9eb1c8",
                      fontSize: 16,
                    }}
                  >
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                borderRadius: 28,
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.08)",
                padding: 22,
                color: "#9eb1c8",
                fontSize: 18,
              }}
            >
              Local processing only. No uploads.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function createSocialImage(width: number, height: number) {
  return new ImageResponse(<SocialCard />, {
    width,
    height,
  });
}
