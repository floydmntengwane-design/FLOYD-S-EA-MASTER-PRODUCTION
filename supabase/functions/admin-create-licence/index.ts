import { handleOptions, json, serviceClient, userClient } from "../_shared/http.ts";

function createKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  const value = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0").toUpperCase()).join("");
  return `FLOYD-${value.match(/.{1,5}/g)!.join("-")}`;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return handleOptions();
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const auth = userClient(request);
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) return json({ error: "Authentication required" }, 401);
  const admin = serviceClient();
  const { data: role } = await admin.from("user_roles").select("role")
    .eq("user_id", user.id).eq("role", "master_admin").maybeSingle();
  if (!role) return json({ error: "Master administrator access required" }, 403);

  const body = await request.json().catch(() => null);
  if (!body || typeof body.customerId !== "string" || typeof body.productId !== "string"
    || !["MT4", "MT5"].includes(body.platform)) return json({ error: "Invalid licence details" }, 400);
  const account = typeof body.tradingAccountNumber === "string" && body.tradingAccountNumber.trim()
    ? body.tradingAccountNumber.trim() : null;
  const isLifetime = body.isLifetime === true;
  const expiresAt = !isLifetime && typeof body.expiresAt === "string" ? body.expiresAt : null;
  if (!isLifetime && (!expiresAt || Number.isNaN(Date.parse(expiresAt)) || Date.parse(expiresAt) <= Date.now())) {
    return json({ error: "Choose a future expiry date or lifetime access" }, 400);
  }
  const { data: customer } = await admin.from("customers")
    .select("id, access_status").eq("id", body.customerId).single();
  if (!customer || customer.access_status !== "active") {
    return json({ error: "Customer must have verified platform access before licensing" }, 409);
  }
  const { data: product } = await admin.from("ea_products").select("id, is_active")
    .eq("id", body.productId).single();
  if (!product?.is_active) return json({ error: "Active EA product not found" }, 404);

  let inserted;
  for (let attempt = 0; attempt < 3; attempt++) {
    const licenceKey = createKey();
    const { data, error } = await admin.rpc("create_licence_for_customer", {
      p_customer_id: customer.id,
      p_product_id: product.id,
      p_platform: body.platform,
      p_trading_account_number: account,
      p_licence_key: licenceKey,
      p_is_lifetime: isLifetime,
      p_expires_at: expiresAt,
      p_created_by: user.id,
    });
    if (data) { inserted = data; break; }
    if (error?.code !== "23505") return json({ error: "Unable to create licence" }, 500);
  }
  if (!inserted) return json({ error: "Unable to generate a unique licence key" }, 500);
  return json(inserted, 201);
});
