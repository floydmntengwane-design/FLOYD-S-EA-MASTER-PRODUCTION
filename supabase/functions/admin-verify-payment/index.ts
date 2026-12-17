import { handleOptions, json, serviceClient, userClient } from "../_shared/http.ts";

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
  if (!body || typeof body.paymentId !== "string") return json({ error: "Payment is required" }, 400);

  const { data: payment } = await admin.from("payments")
    .select("payment_reference, amount_zar, status").eq("id", body.paymentId).single();
  if (!payment || !["pending", "manual_review"].includes(payment.status)) {
    return json({ error: "Payment is not awaiting verification" }, 409);
  }
  const { error } = await admin.rpc("complete_payment", {
    p_payment_reference: payment.payment_reference,
    p_provider_payment_id: null,
    p_amount: Number(payment.amount_zar),
    p_verified_by: user.id,
    p_manual: true,
  });
  if (error) return json({ error: "Payment could not be verified" }, 409);
  return json({ status: "paid" });
});
