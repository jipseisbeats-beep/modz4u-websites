
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });

const getServiceKey = () => {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;

  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (keys) {
    const parsed = JSON.parse(keys);
    if (parsed.default) return parsed.default;
  }

  throw new Error("Server-side Supabase secret key is missing.");
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  try {
    const url = Deno.env.get("SUPABASE_URL");
    if (!url) throw new Error("Supabase URL is missing.");

    const serviceKey = getServiceKey();

    // This client is server-side only and bypasses RLS.
    const adminClient = createClient(url, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });

    // Authenticate the actual caller using their JWT.
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Authentication required." }, 401);
    }

    const token = authorization.slice(7);
    const { data: authData, error: authError } =
      await adminClient.auth.getUser(token);

    if (authError || !authData.user) {
      return jsonResponse({ error: "Invalid session." }, 401);
    }

    const actorId = authData.user.id;

    const body = await req.json();
    const targetUserId = body.targetUserId;
    const suspended = body.suspended;
    const reason = typeof body.reason === "string"
      ? body.reason.trim()
      : "";

    if (
      typeof targetUserId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetUserId) ||
      typeof suspended !== "boolean"
    ) {
      return jsonResponse({ error: "Invalid request." }, 400);
    }

    if (actorId === targetUserId) {
      return jsonResponse(
        { error: "You cannot suspend or restore your own account." },
        403,
      );
    }

    if (suspended && (!reason || reason.length > 500)) {
      return jsonResponse(
        { error: "A suspension reason of 1–500 characters is required." },
        400,
      );
    }

    // Read the caller's real database role.
    const { data: actor, error: actorError } = await adminClient
      .from("profiles")
      .select("id, role, is_suspended")
      .eq("id", actorId)
      .maybeSingle();

    if (actorError || !actor) {
      return jsonResponse({ error: "Administrator profile not found." }, 403);
    }

    if (
      !["admin", "owner"].includes(actor.role) ||
      actor.is_suspended
    ) {
      return jsonResponse({ error: "Permission denied." }, 403);
    }

    // Read the target's real database role and current suspension state.
    const { data: target, error: targetError } = await adminClient
      .from("profiles")
      .select(
        "id, role, is_suspended, suspended_at, suspended_by, suspension_reason",
      )
      .eq("id", targetUserId)
      .maybeSingle();

    if (targetError || !target) {
      return jsonResponse({ error: "Target account not found." }, 404);
    }

    // Owner accounts cannot be suspended or restored through this endpoint.
    if (target.role === "owner") {
      return jsonResponse(
        { error: "Owner accounts are protected." },
        403,
      );
    }

    // Admins can manage customers only.
    if (actor.role === "admin" && target.role !== "customer") {
      return jsonResponse(
        { error: "Only owners can manage administrator accounts." },
        403,
      );
    }

    if (target.is_suspended === suspended) {
      return jsonResponse({
        success: true,
        message: suspended
          ? "Account is already suspended."
          : "Account is already active.",
      });
    }

    const previousProfile = {
      is_suspended: target.is_suspended,
      suspended_at: target.suspended_at,
      suspended_by: target.suspended_by,
      suspension_reason: target.suspension_reason,
    };

    const nextProfile = suspended
      ? {
          is_suspended: true,
          suspended_at: new Date().toISOString(),
          suspended_by: actorId,
          suspension_reason: reason,
        }
      : {
          is_suspended: false,
          suspended_at: null,
          suspended_by: null,
          suspension_reason: null,
        };

    const updateAuthBan = async (ban: boolean) => {
      const { error } = await adminClient.auth.admin.updateUserById(
        targetUserId,
        {
          ban_duration: ban ? "876000h" : "none",
        },
      );
      if (error) throw error;
    };

    const restoreProfile = async () => {
      const { error } = await adminClient
        .from("profiles")
        .update(previousProfile)
        .eq("id", targetUserId);
      if (error) throw error;
    };

    // On suspension, mark the database profile first so RLS
    // blocks access immediately, then apply the Auth ban.
    // On restoration, lift the Auth ban first while RLS
    // continues blocking access until the profile is restored.
    if (suspended) {
      const { error } = await adminClient
        .from("profiles")
        .update(nextProfile)
        .eq("id", targetUserId);

      if (error) {
        return jsonResponse({ error: "Could not update account status." }, 500);
      }

      try {
        await updateAuthBan(true);
      } catch (error) {
        await restoreProfile();
        throw error;
      }
    } else {
      await updateAuthBan(false);

      const { error } = await adminClient
        .from("profiles")
        .update(nextProfile)
        .eq("id", targetUserId);

      if (error) {
        await updateAuthBan(true);
        return jsonResponse(
          { error: "Could not restore account profile." },
          500,
        );
      }
    }

    // Attribute the audit event to the verified administrator.
    // Service-role database requests have no auth.uid(), so
    // this insert is deliberately explicit and server-side.
    const { error: logError } = await adminClient
      .from("admin_activity_logs")
      .insert({
        actor_id: actorId,
        action: suspended
          ? "account.suspended"
          : "account.reinstated",
        target_type: "profiles",
        target_id: targetUserId,
        details: {
          target_role: target.role,
          reason: suspended ? reason : null,
        },
      });

    if (logError) {
      // Roll back both sides if the audit record cannot be saved.
      try {
        await updateAuthBan(!suspended);
        await restoreProfile();
      } catch (rollbackError) {
        console.error("Account rollback failed:", rollbackError);
      }

      console.error("Audit insert failed:", logError);
      return jsonResponse(
        { error: "Audit logging failed. Check account state before retrying." },
        500,
      );
    }

    return jsonResponse({
      success: true,
      message: suspended
        ? "Account suspended successfully."
        : "Account restored successfully.",
    });
  } catch (error) {
    console.error("Account suspension error:", error);
    return jsonResponse(
      { error: "The account operation could not be completed." },
      500,
    );
  }
});


/* To invoke locally:

  1. Run `supabase start` (see: https://supabase.com/docs/reference/cli/supabase-start)
  2. Make an HTTP request:

  curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/manage-account-suspension' \
    --header 'apiKey: sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH' \
    --data '{"name":"Functions"}'

*/
