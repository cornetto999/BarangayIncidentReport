import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-itexmo-signature",
};

const DAILY_REPORT_LIMIT = 5;
const HOURLY_STATUS_LIMIT = 20;

const VALID_CATEGORIES = [
  "flood","fire","medical","crime","infrastructure","environmental","utility","other",
];

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function extractCategory(raw: string): string {
  const lower = raw.toLowerCase();
  for (const cat of VALID_CATEGORIES) {
    if (lower.startsWith(cat)) return cat;
  }
  return "other";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // --- Signature validation (ITEXMO) ---
  const itexmoSecret = Deno.env.get("ITEXMO_WEBHOOK_SECRET");
  if (itexmoSecret) {
    const sig = req.headers.get("x-itexmo-signature");
    if (sig !== itexmoSecret) {
      return json({ error: "Invalid webhook signature" }, 401);
    }
  }

  let payload: Record<string, string>;
  try {
    const contentType = req.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      payload = await req.json();
    } else {
      const text = await req.text();
      const params = new URLSearchParams(text);
      payload = Object.fromEntries(params.entries());
    }
  } catch {
    return json({ error: "Invalid payload" }, 400);
  }

  const phone: string = (payload.from || payload.sender || payload.mobile || "").trim();
  const body: string = (payload.message || payload.body || payload.text || "").trim().toUpperCase();
  const itexmoId: string = payload.message_id || payload.id || "";

  if (!phone || !body) {
    return json({ error: "Missing phone or body" }, 400);
  }

  // Log raw inbound
  await supabase.from("sms_messages").insert({
    direction: "inbound",
    phone,
    body,
    raw_payload: payload,
    itexmo_message_id: itexmoId,
  });

  const today = new Date().toISOString().split("T")[0];

  // --- Ban check ---
  const { data: ban } = await supabase
    .from("bans")
    .select("id, expires_at")
    .eq("type", "phone")
    .eq("value", phone)
    .maybeSingle();

  if (ban) {
    const expired = ban.expires_at && new Date(ban.expires_at) < new Date();
    if (!expired) {
      await sendReply(supabase, phone, "Your number has been blocked from using this service.");
      return json({ ok: true });
    }
  }

  // --- Keyword filter ---
  const { data: filters } = await supabase.from("keyword_filters").select("pattern");
  if (filters) {
    for (const f of filters) {
      try {
        const re = new RegExp(f.pattern, "i");
        if (re.test(body)) {
          await sendReply(supabase, phone, "Your message was rejected due to inappropriate content.");
          return json({ ok: true });
        }
      } catch { /* skip invalid regex */ }
    }
  }

  // --- Parse command ---
  if (body.startsWith("STATUS")) {
    // STATUS <TICKET_NO>
    const parts = body.split(/\s+/);
    const ticketNo = parts[1];
    if (!ticketNo) {
      await sendReply(supabase, phone, "FORMAT: STATUS BRG-2024-00001");
      return json({ ok: true });
    }

    // Rate limit STATUS (20/hour)
    const hourKey = `phone:${phone}:status:${new Date().toISOString().substring(0, 13)}`;
    const { data: sl } = await supabase.from("rate_limits").select("count").eq("key", hourKey).eq("action", "status").eq("window_date", today).maybeSingle();
    if (sl && sl.count >= HOURLY_STATUS_LIMIT) {
      await sendReply(supabase, phone, "Too many STATUS queries. Please wait an hour.");
      return json({ ok: true });
    }
    await supabase.from("rate_limits").upsert({ key: hourKey, action: "status", count: (sl?.count ?? 0) + 1, window_date: today }, { onConflict: "key,action,window_date" });

    const { data: incident } = await supabase.from("incidents").select("ticket_number, status, category, created_at, updated_at").eq("ticket_number", ticketNo).maybeSingle();
    if (!incident) {
      await sendReply(supabase, phone, `Ticket ${ticketNo} not found. Check your ticket number and try again.`);
    } else {
      const msg = `TICKET: ${incident.ticket_number}\nCATEGORY: ${incident.category.toUpperCase()}\nSTATUS: ${incident.status.replace(/_/g, " ").toUpperCase()}\nFILED: ${new Date(incident.created_at).toLocaleDateString("en-PH")}\nUPDATED: ${new Date(incident.updated_at).toLocaleDateString("en-PH")}`;
      await sendReply(supabase, phone, msg);
    }
    return json({ ok: true });
  }

  if (body.startsWith("REPORT")) {
    // REPORT <CATEGORY> <PUROK> <LANDMARK> <DETAILS>
    const parts = body.replace(/^REPORT\s*/i, "").trim().split(/\s+/);

    // Rate limit REPORT (5/day)
    const { data: rl } = await supabase.from("rate_limits").select("count").eq("key", `phone:${phone}`).eq("action", "report").eq("window_date", today).maybeSingle();
    if (rl && rl.count >= DAILY_REPORT_LIMIT) {
      await sendReply(supabase, phone, "Daily report limit reached (5/day). Try again tomorrow.");
      return json({ ok: true });
    }

    const rawCategory = parts[0] || "";
    const category = extractCategory(rawCategory);
    const purok = parts[1] || "Unknown";
    const landmark = parts[2] || "Not specified";
    const details = parts.slice(3).join(" ") || "No additional details";
    const address_text = `${purok} near ${landmark}`;
    const description = details;

    // Check if new phone number (first-time sender) -> under_review
    const { data: prevReports } = await supabase.from("sms_messages").select("id").eq("phone", phone).eq("direction", "inbound").limit(2);
    const isNewSender = !prevReports || prevReports.length <= 1;
    const status = isNewSender ? "under_review" : "submitted";

    const { data: incident, error } = await supabase.from("incidents").insert({
      ticket_number: "",
      category,
      severity: "medium",
      status,
      source: "sms",
      reporter_phone: phone,
      address_text,
      description,
    }).select("ticket_number").single();

    if (error || !incident) {
      await sendReply(supabase, phone, "Failed to submit your report. Please try again.");
      return json({ ok: true });
    }

    // Update rate limit
    await supabase.from("rate_limits").upsert({ key: `phone:${phone}`, action: "report", count: (rl?.count ?? 0) + 1, window_date: today }, { onConflict: "key,action,window_date" });

    const statusNote = isNewSender ? " Your report is under review by staff." : "";
    await sendReply(supabase, phone, `Report received! Ticket: ${incident.ticket_number}.${statusNote} Check status: SMS "STATUS ${incident.ticket_number}"`);
    return json({ ok: true });
  }

  // Unknown command
  await sendReply(supabase, phone, "Unknown command. Send: REPORT [CATEGORY] [PUROK] [LANDMARK] [DETAILS] or STATUS [TICKET_NO]. For help visit the barangay hall.");
  return json({ ok: true });
});

async function sendReply(supabase: ReturnType<typeof createClient>, phone: string, message: string) {
  // Call sms_outbound_sender edge function
  const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/sms_outbound_sender`;
  try {
    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      },
      body: JSON.stringify({ phone, message }),
    });
  } catch (e) {
    console.error("Failed to send reply:", e);
  }
}
