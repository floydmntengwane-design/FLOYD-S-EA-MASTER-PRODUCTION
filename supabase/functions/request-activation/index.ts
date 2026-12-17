import { handleOptions, json, serviceClient, userClient } from "../_shared/http.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return handleOptions();
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const auth = userClient(request);
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) return json({ error: "Authentication required" }, 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body.licenceId !== "string") return json({ error: "Licence is required" }, 400);
  const platform = body.platform;
  const account = typeof body.tradingAccountNumber === "string" ? body.tradingAccountNumber.trim() : null;
  if (!["MT4", "MT5"].includes(platform)) return json({ error: "Choose MT4 or MT5" }, 400);

  const admin = serviceClient();
  const { data: licence } = await admin.from("licences")
    .select("id, platform, customer_id, status").eq("id", body.licenceId).single();
  if (!licence || licence.platform !== platform) return json({ error: "Licence not found for this platform" }, 404);
  const { data: customer } = await admin.from("customers")
    .select("id, user_id, access_status").eq("id", licence.customer_id).single();
  if (!customer || customer.user_id !== user.id) return json({ error: "Licence not found" }, 404);
  if (customer.access_status !== "active") return json({ error: "Platform access must be paid before activation" }, 403);
  if (licence.status === "revoked" || licence.status === "suspended") {
    return json({ error: "This licence cannot be activated" }, 409);
  }

  const { error } = await admin.from("licence_activations").insert({
    licence_id: licence.id,
    platform,
    trading_account_number: account,
    event: "requested",
    details: { requested_by: user.id },
  });
  if (error) return json({ error: "Unable to submit activation request" }, 500);
  return json({ status: "requested" }, 201);
});
