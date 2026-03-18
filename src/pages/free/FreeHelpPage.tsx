import { Link } from "react-router-dom";

export default function FreeHelpPage() {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 480, margin: "0 auto", padding: "16px", color: "#111", fontSize: 14, lineHeight: 1.6 }}>
      <div style={{ marginBottom: 16, paddingBottom: 12, borderBottom: "2px solid #111" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Link to="/" style={{ color: "#111", textDecoration: "none", fontSize: 18, lineHeight: 1 }}>←</Link>
          <div style={{ fontWeight: 700, fontSize: 16 }}>📖 Help &amp; Emergency Hotlines</div>
        </div>
        <div style={{ color: "#555", fontSize: 12, marginTop: 2 }}>Free Mode — No data consumed</div>
        <div style={{ marginTop: 8, display: "flex", gap: 8, fontSize: 12 }}>
          <Link to="/" style={{ color: "#111", textDecoration: "underline" }}>Home</Link>
          <span>·</span>
          <Link to="/free/report" style={{ color: "#111", textDecoration: "underline" }}>Submit Report</Link>
          <span>·</span>
          <Link to="/free/status" style={{ color: "#111", textDecoration: "underline" }}>Check Status</Link>
        </div>
      </div>

      {/* Emergency Hotlines */}
      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, borderBottom: "1px solid #ddd", paddingBottom: 6, marginBottom: 12 }}>🚨 Emergency Hotlines</h2>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            {[
              { agency: "National Emergency Hotline", number: "911" },
              { agency: "NDRRMC (Disaster Risk Reduction)", number: "(02) 8911-5061" },
              { agency: "BFP (Bureau of Fire Protection)", number: "(02) 8426-0219 / 117" },
              { agency: "PNP (Philippine National Police)", number: "117 / (02) 8722-0650" },
              { agency: "Red Cross Philippines", number: "(02) 8527-8385 / 143" },
              { agency: "DOH COVID Hotline", number: "1555" },
            ].map((h) => (
              <tr key={h.agency} style={{ borderBottom: "1px solid #f0f0f0" }}>
                <td style={{ padding: "7px 0", color: "#555", fontSize: 13 }}>{h.agency}</td>
                <td style={{ padding: "7px 0", fontWeight: 700, textAlign: "right", fontFamily: "monospace", fontSize: 14 }}>
                  <a href={`tel:${h.number.replace(/\s|\(|\)|-/g, "")}`} style={{ color: "#111", textDecoration: "none" }}>{h.number}</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* SMS Format Guide */}
      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, borderBottom: "1px solid #ddd", paddingBottom: 6, marginBottom: 12 }}>📱 SMS Reporting (No Data Required)</h2>
        <p style={{ marginBottom: 12, color: "#444", fontSize: 13 }}>
          No internet? Send a text message to the barangay LGU number. Standard SMS rates apply.
        </p>

        <div style={{ background: "#f9f9f9", border: "1px solid #ddd", borderRadius: 6, padding: 14, marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "#888", marginBottom: 6 }}>Submit a Report</div>
          <code style={{ display: "block", fontSize: 13, background: "#111", color: "#fff", padding: "8px 12px", borderRadius: 4, marginBottom: 8 }}>
            REPORT [CATEGORY] [PUROK] [LANDMARK] [DETAILS]
          </code>
          <div style={{ fontSize: 12, color: "#555" }}>
            <strong>Example:</strong><br />
            <code>REPORT FLOOD PUROK3 NEAR HALL Knee-deep water blocking road</code>
          </div>
        </div>

        <div style={{ background: "#f9f9f9", border: "1px solid #ddd", borderRadius: 6, padding: 14, marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "#888", marginBottom: 6 }}>Check Status</div>
          <code style={{ display: "block", fontSize: 13, background: "#111", color: "#fff", padding: "8px 12px", borderRadius: 4, marginBottom: 8 }}>
            STATUS BRG-2024-00001
          </code>
          <div style={{ fontSize: 12, color: "#555" }}>
            Reply with your ticket number from the confirmation SMS.
          </div>
        </div>

        <div style={{ fontSize: 12, color: "#555" }}>
          <strong>Categories:</strong> FLOOD · FIRE · MEDICAL · CRIME · INFRASTRUCTURE · ENVIRONMENTAL · UTILITY · OTHER
        </div>
      </section>

      {/* Zero-Rating Info */}
      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, borderBottom: "1px solid #ddd", paddingBottom: 6, marginBottom: 12 }}>🌐 Free Web Portal (Zero-Rated)</h2>
        <p style={{ fontSize: 13, color: "#444" }}>
          This portal is a candidate for telco zero-rating through Globe, Smart, and DITO. 
          Zero-rated means browsing this site does not consume your mobile data — approved by your telco provider.
        </p>
        <ul style={{ fontSize: 13, color: "#444", paddingLeft: 18, marginTop: 8 }}>
          <li>Works on 2G / EDGE connection</li>
          <li>No images, no external scripts</li>
          <li>Under 50KB per page</li>
          <li>Text-only — maximum accessibility</li>
        </ul>
      </section>

      {/* Wi-Fi Captive Portal */}
      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, borderBottom: "1px solid #ddd", paddingBottom: 6, marginBottom: 12 }}>📶 Barangay Wi-Fi Access</h2>
        <p style={{ fontSize: 13, color: "#444" }}>
          Some barangays have community Wi-Fi routers (OpenWRT/MikroTik). Connect to the barangay Wi-Fi hotspot —
          no subscription required. The captive portal redirects you to this reporting page automatically.
        </p>
      </section>

      {/* Anti-Abuse Notice */}
      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, borderBottom: "1px solid #ddd", paddingBottom: 6, marginBottom: 12 }}>⚠ Fair Use Policy</h2>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <tbody>
            {[
              ["Web portal reports per phone/day", "5 maximum"],
              ["SMS reports per phone/day", "5 maximum"],
              ["SMS status checks per hour", "20 maximum"],
              ["First-time SMS senders", "Queued for staff review"],
              ["Spam / inappropriate content", "Auto-rejected, flagged"],
            ].map(([rule, limit]) => (
              <tr key={rule} style={{ borderBottom: "1px solid #f0f0f0" }}>
                <td style={{ padding: "6px 0", color: "#555" }}>{rule}</td>
                <td style={{ padding: "6px 0", fontWeight: 600, textAlign: "right" }}>{limit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div style={{ marginTop: 20, paddingTop: 12, borderTop: "1px solid #ddd", fontSize: 11, color: "#888", textAlign: "center" }}>
        Free Mode — No external scripts · Works on 2G · Text only
      </div>
    </div>
  );
}
