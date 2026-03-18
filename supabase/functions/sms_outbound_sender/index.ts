import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  let body: { phone: string; message: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const { phone, message } = body;
  if (!phone || !message) {
    return json({ error: "phone and message are required" }, 400);
  }

  const itexmoApiKey = Deno.env.get("ITEXMO_API_KEY");
  const itexmoSender = Deno.env.get("ITEXMO_SENDER_ID") || "BRGY-LGU";

  let itexmoMessageId = "";
  let sendError = null;

  if (itexmoApiKey) {
    // ITEXMO API call with up to 3 retries
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const resp = await fetch("https://www.itexmo.com/php_api/api.php", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            1: phone,
            2: message,
            3: itexmoApiKey,
            senid: itexmoSender,
          }),
        });
        const text = await resp.text();
        if (resp.ok && !text.startsWith("Error")) {
          itexmoMessageId = text.trim();
          sendError = null;
          break;
        } else {
          sendError = `ITEXMO error: ${text}`;
        }
      } catch (e) {
        sendError = String(e);
        if (attempt < 3) await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    }
  } else {
    // No API key configured — log only (dev mode)
    console.log(`[SMS DEV] To: ${phone} | Message: ${message}`);
  }

  // Log outbound
  await supabase.from("sms_messages").insert({
    direction: "outbound",
    phone,
    body: message,
    itexmo_message_id: itexmoMessageId || null,
    raw_payload: sendError ? { error: sendError } : { sent: true },
  });

  if (sendError) {
    return json({ ok: false, error: sendError }, 500);
  }

  return json({ ok: true, itexmo_message_id: itexmoMessageId });
});
