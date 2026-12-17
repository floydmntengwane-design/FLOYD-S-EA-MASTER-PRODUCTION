import { handleOptions, json, serviceClient, userClient } from "../_shared/http.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return handleOptions();
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const auth = userClient(request);
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) return json({ error: "Authentication required" }, 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body.key !== "string" || !["MT4", "MT5"].includes(body.platform)) {
    return json({ error: "Licence key and supported platform are required" }, 400);
  }
  const admin = serviceClient();
  const { data: licence } = await admin.from("licences")
    .select("id, customer_id, platform, status, expires_at, is_lifetime, trading_account_number")
    .eq("licence_key", body.key.trim()).maybeSingle();
  if (!licence) return json({ valid: false, reason: "not_found" }, 404);
  const { data: customer } = await admin.from("customers")
    .select("user_id, access_status").eq("id", licence.customer_id).single();
  if (!customer || customer.user_id !== user.id) return json({ valid: false, reason: "not_found" }, 404);

  const account = typeof body.tradingAccountNumber === "string" ? body.tradingAccountNumber.trim() : null;
  const accountMatches = !licence.trading_account_number || licence.trading_account_number === account;
  const unexpired = licence.is_lifetime || !licence.expires_at || new Date(licence.expires_at) > new Date();
  const valid = licence.status === "active" && licence.platform === body.platform
    && customer.access_status === "active" && unexpired && accountMatches;
  const reason = valid ? null
    : licence.status !== "active" ? licence.status
    : licence.platform !== body.platform ? "platform_mismatch"
    : customer.access_status !== "active" ? "platform_access_inactive"
    : !unexpired ? "expired" : "account_mismatch";

  const { error } = await admin.from("licence_activations").insert({
    licence_id: licence.id,
    platform: body.platform,
    trading_account_number: account,
    event: valid ? "validated" : "rejected",
    details: { reason },
  });
  if (error) return json({ error: "Unable to record validation" }, 500);
  return json({ valid, reason }, valid ? 200 : 403);
});
