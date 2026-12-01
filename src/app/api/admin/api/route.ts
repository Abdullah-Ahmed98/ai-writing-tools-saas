import { NextRequest } from "next/server";
import { AppError, forbidden, toAppError } from "@/lib/errors";
import { getSessionUser } from "@/lib/auth/session";
import {
  getProviderConfig,
  getStoredCredentialInfo,
  saveCredential,
  deleteCredential,
  upsertProviderConfig,
  setProviderSetting,
  getProviderSetting,
  audit,
} from "@/lib/providers/config-service";
import { ANTHROPIC_MODELS } from "@/lib/providers/anthropic";
import { OPENAI_MODELS } from "@/lib/providers/openai";
import { testLlmConnection } from "@/lib/providers/llm";
import { PROVIDER_PRESETS, getPreset } from "@/lib/providers/catalog";
import { testCopyleaksCredentials } from "@/lib/providers/copyleaks";
import { testQuetextCredentials } from "@/lib/providers/quetext";

export const dynamic = "force-dynamic";

async function requireAdmin(req: NextRequest) {
  const user = await getSessionUser(req.headers.get("cookie"));
  if (!user) throw forbidden();
  if (user.role !== "admin") throw forbidden();
  return user;
}

/**
 * GET — returns current provider statuses, stored credential info (masked),
 * and available models for the admin UI to render. No plaintext secrets.
 */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    const anthropicCfg = await getProviderConfig("anthropic");
    const copyleaksCfg = await getProviderConfig("copyleaks");
    const anthropicCred = await getStoredCredentialInfo("anthropic");
    const copyleaksCred = await getStoredCredentialInfo("copyleaks");
    const openaiCfg = await getProviderConfig("openai");
    const openaiCred = await getStoredCredentialInfo("openai");
    const llmCred = await getStoredCredentialInfo("llm");
    const quetextCfg = await getProviderConfig("quetext");
    const quetextCred = await getStoredCredentialInfo("quetext");

    return Response.json({
      ok: true,
      presets: PROVIDER_PRESETS,
      anthropic: { config: anthropicCfg, credential: anthropicCred, models: ANTHROPIC_MODELS },
      openai: { config: openaiCfg, credential: openaiCred, models: OPENAI_MODELS },
      llm: {
        config: (await getProviderConfig("llm")) ?? openaiCfg ?? anthropicCfg,
        credential: llmCred ?? openaiCred ?? anthropicCred,
        settings: await getProviderSetting("llm_config"),
      },
      copyleaks: { config: copyleaksCfg, credential: copyleaksCred },
      quetext: { config: quetextCfg, credential: quetextCred },
      plagiarismProvider: (await getProviderSetting<string>("plagiarism_provider")) ?? null,
      activeAiProvider: (await getProviderSetting<string>("active_ai_provider")) ?? "llm",
    });
  } catch (e) {
    const appErr = toAppError(e, "admin-api");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}

/**
 * POST — admin actions:
 *  { action: "test_llm", provider, baseUrl?, apiKey? }
 *  { action: "save_llm", provider, baseUrl?, apiKey, model?, mode? }
 *  { action: "disconnect_llm" }
 *  { action: "test_copyleaks", email, apiKey }
 *  { action: "save_copyleaks", email, apiKey, mode }
 *  { action: "disconnect_copyleaks" }
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin(req);
    const body = await req.json().catch(() => ({}));

    switch (body.action) {
      case "test_llm": {
        const preset = getPreset(body.provider ? String(body.provider) : null);
        const result = await testLlmConnection({
          protocol: preset.protocol,
          baseUrl: String(body.baseUrl ?? "") || preset.baseUrl || undefined,
          apiKey: body.apiKey ? String(body.apiKey) : undefined,
        });
        return Response.json({ ok: result.ok, result, preset });
      }

      case "test_copyleaks": {
        const result = await testCopyleaksCredentials({
          email: String(body.email ?? ""),
          apiKey: String(body.apiKey ?? ""),
        });
        return Response.json({ ok: result.ok, result });
      }

      case "test_quetext": {
        const result = await testQuetextCredentials(body.apiKey ? String(body.apiKey) : undefined);
        return Response.json({ ok: result.ok, result });
      }

      case "save_quetext": {
        const apiKey = String(body.apiKey ?? "");
        if (!apiKey) throw new AppError("validation", "API key is required.", 422);

        const testResult = await testQuetextCredentials(apiKey);
        if (!testResult.ok) {
          return Response.json({ ok: false, error: "test_failed", testResult, note: "Key not saved because verification failed." }, { status: 422 });
        }

        await saveCredential("quetext", { apiKey }, admin.id);
        await upsertProviderConfig(
          "quetext",
          {
            status: "connected",
            active: true,
            enabled: true,
            lastValidatedAt: new Date().toISOString(),
            lastValidationNote: testResult.note ?? "Verified.",
          },
          admin.id,
        );
        await setProviderSetting("plagiarism_provider", "quetext");
        // One active plagiarism backend at a time.
        await upsertProviderConfig("copyleaks", { enabled: false, active: false }, admin.id);
        await audit("quetext_connected", "quetext", { by: admin.id });

        return Response.json({ ok: true, saved: true });
      }

      case "disconnect_quetext": {
        await deleteCredential("quetext", admin.id);
        return Response.json({ ok: true });
      }

      case "save_llm": {
        const apiKey = String(body.apiKey ?? "");
        if (!apiKey) throw new AppError("validation", "API key is required.", 422);

        const preset = getPreset(body.provider ? String(body.provider) : null);
        const baseUrl = (String(body.baseUrl ?? "") || preset.baseUrl).replace(/\/+$/, "");
        if (!baseUrl) throw new AppError("validation", "Base URL is required for a custom provider.", 422);

        const model = body.model ? String(body.model) : null;
        const mode = (body.mode as "production" | "sandbox" | "development") ?? "production";

        // Verify before saving — never overwrite a working key with an unverified one.
        const testResult = await testLlmConnection({ protocol: preset.protocol, baseUrl, apiKey });
        if (!testResult.ok) {
          return Response.json({ ok: false, error: "test_failed", testResult, note: "Key not saved because verification failed." }, { status: 422 });
        }

        await saveCredential("llm", { apiKey }, admin.id);
        await setProviderSetting("llm_config", {
          preset: preset.id,
          protocol: preset.protocol,
          baseUrl,
          model,
          // Keep the discovered list so the dropdown survives a reload.
          models: testResult.models ?? preset.models,
          mode,
        });
        await upsertProviderConfig(
          "llm",
          {
            status: "connected",
            active: true,
            enabled: true,
            model,
            mode,
            lastValidatedAt: new Date().toISOString(),
            lastValidationNote: testResult.note ?? "Verified.",
          },
          admin.id,
        );
        await setProviderSetting("active_ai_provider", "llm");
        await audit("llm_connected", preset.id, { by: admin.id });

        return Response.json({ ok: true, saved: true, activeProvider: "llm", provider: preset.id });
      }

      case "disconnect_llm": {
        await deleteCredential("llm", admin.id);
        await upsertProviderConfig("llm", { status: "disconnected", active: false, enabled: false }, admin.id);
        return Response.json({ ok: true });
      }

      case "save_copyleaks": {
        const email = String(body.email ?? "");
        const apiKey = String(body.apiKey ?? "");
        if (!email || !apiKey) throw new AppError("validation", "Email and API key are required.", 422);

        const testResult = await testCopyleaksCredentials({ email, apiKey });
        if (!testResult.ok) {
          return Response.json({ ok: false, error: "test_failed", testResult }, { status: 422 });
        }

        await saveCredential("copyleaks", { email, apiKey }, admin.id);
        await upsertProviderConfig(
          "copyleaks",
          {
            status: "connected",
            active: true,
            enabled: true,
            mode: (body.mode as "production" | "sandbox" | "development") ?? "production",
            lastValidatedAt: new Date().toISOString(),
            lastValidationNote: testResult.note ?? "Authenticated.",
          },
          admin.id,
        );
        await setProviderSetting("plagiarism_provider", "copyleaks");
        // One active plagiarism backend at a time.
        await upsertProviderConfig("quetext", { enabled: false, active: false }, admin.id);

        return Response.json({ ok: true, saved: true });
      }

      case "disconnect_copyleaks": {
        await deleteCredential("copyleaks", admin.id);
        return Response.json({ ok: true });
      }

      case "set_active_ai_provider": {
        const p = String(body.provider ?? "");
        if (!["anthropic", "openai", "llm"].includes(p)) throw new AppError("validation", "Unsupported provider.", 422);
        await setProviderSetting("active_ai_provider", p);
        await audit("active_ai_provider_set", p, { by: admin.id });
        return Response.json({ ok: true });
      }

      default:
        throw new AppError("validation", `Unknown action: ${String(body.action)}`, 422);
    }
  } catch (e) {
    const appErr = toAppError(e, "admin-api");
    return Response.json(appErr.toJSON(), { status: appErr.httpStatus });
  }
}
