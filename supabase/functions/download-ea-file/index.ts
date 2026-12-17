import { handleOptions, json, serviceClient, userClient } from "../_shared/http.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return handleOptions();
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const auth = userClient(request);
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) return json({ error: "Authentication required" }, 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body.licenceId !== "string" || typeof body.fileId !== "string") {
    return json({ error: "Licence and file are required" }, 400);
  }
  const admin = serviceClient();
  const { data: licence } = await admin.from("licences")
    .select("id, customer_id, product_id, status, expires_at, is_lifetime")
    .eq("id", body.licenceId).single();
  if (!licence) return json({ error: "Licence not found" }, 404);
  const { data: customer } = await admin.from("customers")
    .select("user_id, access_status").eq("id", licence.customer_id).single();
  if (!customer || customer.user_id !== user.id) return json({ error: "Licence not found" }, 404);
  const unexpired = licence.is_lifetime || !licence.expires_at || new Date(licence.expires_at) > new Date();
  if (licence.status !== "active" || customer.access_status !== "active" || !unexpired) {
    return json({ error: "An active licence and paid platform access are required" }, 403);
  }

  const { data: file } = await admin.from("ea_files")
    .select("storage_path, file_name, file_kind, version:ea_versions!inner(product_id,platform)")
    .eq("id", body.fileId).eq("file_kind", "compiled").single();
  const version = file?.version as { product_id: string; platform: string } | undefined;
  if (!file || version?.product_id !== licence.product_id || version.platform !== licence.platform) {
    return json({ error: "File not available to this licence" }, 404);
  }
  const { data: signed, error } = await admin.storage.from("ea-files")
    .createSignedUrl(file.storage_path, 60, { download: file.file_name });
  if (error || !signed) return json({ error: "Unable to create secure download" }, 500);
  return json({ url: signed.signedUrl, expiresIn: 60 });
});
