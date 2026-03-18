import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const VALID_CATEGORIES = [
  "flood","fire","medical","crime","infrastructure","environmental","utility","other",
];
const VALID_SEVERITIES = ["low", "medium", "high", "critical"];
const PHONE_REGEX = /^(09|\+639)\d{9}$/;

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
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  let body: Record<string, string>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const {
    category,
    severity = "medium",
    description,
    zone_id,
    address_text,
    phone,
    barangay_id,
    gps_lat,
    gps_lng,
    image_paths, // JSON array of storage paths uploaded by client
  } = body as Record<string, string> & { image_paths?: string };

  // --- Field validation ---
  if (!category || !VALID_CATEGORIES.includes(category)) {
    return json({ error: "Invalid or missing category." }, 422);
  }
  if (!VALID_SEVERITIES.includes(severity)) {
    return json({ error: "Invalid severity." }, 422);
  }
  if (!description || description.trim().length < 10) {
    return json({ error: "Description must be at least 10 characters." }, 422);
  }
  if (!address_text || address_text.trim().length < 5) {
    return json({ error: "Address/landmark is required." }, 422);
  }
  if (phone && phone.trim() && !PHONE_REGEX.test(phone.replace(/\s/g, ""))) {
    return json({ error: "Invalid Philippine mobile number format." }, 422);
  }

  const normalizedPhone = phone && phone.trim() ? phone.replace(/\s/g, "") : null;

  // --- Insert incident ---
  const { data: incident, error: insertError } = await supabase
    .from("incidents")
    .insert({
      ticket_number: "",
      barangay_id: barangay_id || null,
      zone_id: zone_id || null,
      category,
      severity,
      status: "submitted",
      source: "web",
      reporter_phone: normalizedPhone,
      address_text: address_text.trim(),
      description: description.trim(),
      gps_lat: gps_lat ? parseFloat(gps_lat) : null,
      gps_lng: gps_lng ? parseFloat(gps_lng) : null,
    })
    .select("ticket_number, id")
    .single();

  if (insertError) {
    console.error("Insert error:", insertError);
    return json({ error: "Failed to submit report. Please try again." }, 500);
  }

  // --- Link uploaded images ---
  let parsedPaths: string[] = [];
  try {
    parsedPaths = image_paths ? JSON.parse(image_paths) : [];
  } catch {
    // ignore bad parse
  }

  if (parsedPaths.length > 0) {
    const imageRows = parsedPaths.map((p: string) => ({
      incident_id: incident.id,
      storage_path: p,
      file_name: p.split("/").pop() || "unknown",
    }));
    await supabase.from("incident_images").insert(imageRows);
  }

  return json({
    success: true,
    ticket_number: incident.ticket_number,
    incident_id: incident.id,
    message: `Report submitted successfully. Your ticket number is ${incident.ticket_number}.`,
  });
});
