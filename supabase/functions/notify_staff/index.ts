import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  let body: { incident_id: string; type: string; message: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400, headers: corsHeaders });
  }

  const { incident_id, type, message } = body;
  if (!incident_id || !type || !message) {
    return new Response(JSON.stringify({ error: "incident_id, type, message required" }), { status: 400, headers: corsHeaders });
  }

  // Get incident to find barangay_id
  const { data: incident } = await supabase
    .from("incidents")
    .select("barangay_id")
    .eq("id", incident_id)
    .single();

  if (!incident) {
    return new Response(JSON.stringify({ error: "Incident not found" }), { status: 404, headers: corsHeaders });
  }

  // Get all staff assigned to this barangay or assigned to this incident
  const { data: assignments } = await supabase
    .from("incident_assignments")
    .select("assigned_to")
    .eq("incident_id", incident_id);

  const { data: barangayStaff } = await supabase
    .from("staff_profiles")
    .select("id")
    .eq("barangay_id", incident.barangay_id);

  const userIds = new Set<string>();
  assignments?.forEach((a) => userIds.add(a.assigned_to));
  barangayStaff?.forEach((s) => userIds.add(s.id));

  if (userIds.size === 0) {
    return new Response(JSON.stringify({ ok: true, notified: 0 }), { headers: corsHeaders });
  }

  const notifications = Array.from(userIds).map((user_id) => ({
    user_id,
    incident_id,
    type,
    message,
  }));

  const { error } = await supabase.from("notifications").insert(notifications);

  if (error) {
    console.error("Notification insert error:", error);
    return new Response(JSON.stringify({ error: "Failed to insert notifications" }), { status: 500, headers: corsHeaders });
  }

  return new Response(JSON.stringify({ ok: true, notified: notifications.length }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
