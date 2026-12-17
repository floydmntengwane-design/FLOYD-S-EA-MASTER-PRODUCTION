import { handleOptions, json, serviceClient, userClient } from "../_shared/http.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return handleOptions();
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const auth = userClient(request);
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) return json({ error: "Authentication required" }, 401);

  const admin = serviceClient();
  const { data: customer, error: customerError } = await admin.from("customers")
    .select("id, customer_reference, access_status").eq("user_id", user.id).single();
  if (customerError || !customer) return json({ error: "Customer record not found" }, 404);
  if (customer.access_status === "active") return json({ error: "Platform access is already active" }, 409);

  const { data: existingPayment } = await admin.from("payments")
    .select("payment_reference")
    .eq("customer_id", customer.id)
    .eq("purpose", "platform_access")
    .eq("provider", "manual_whatsapp")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existingPayment) {
    return json({ paymentReference: existingPayment.payment_reference, customerReference: customer.customer_reference });
  }

  const reference = `FLOYD-${crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
  const { error } = await admin.from("payments").insert({
    customer_id: customer.id,
    payment_reference: reference,
    purpose: "platform_access",
    amount_zar: 250,
    provider: "manual_whatsapp",
    status: "pending",
  });
  if (error?.code === "23505") {
    const { data: concurrentRequest } = await admin.from("payments")
      .select("payment_reference")
      .eq("customer_id", customer.id)
      .eq("purpose", "platform_access")
      .eq("provider", "manual_whatsapp")
      .eq("status", "pending")
      .maybeSingle();
    if (concurrentRequest) {
      return json({ paymentReference: concurrentRequest.payment_reference, customerReference: customer.customer_reference });
    }
  }
  if (error) return json({ error: "Unable to create payment request" }, 500);
  return json({ paymentReference: reference, customerReference: customer.customer_reference }, 201);
});
