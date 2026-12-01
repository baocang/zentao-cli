import type { Profile } from '../types/index.js';
import { ZentaoClient, createClient, withRequestSignal } from '../api/index.js';
import { ZentaoError } from '../errors.js';
import { getCurrentProfile, getProfile, getProfileConfig, buildProfile, normalizeServerUrl, findProfileByKey, saveProfile } from '../config/store.js';
import { commandSignal } from '../utils/lifecycle.js';
import { login, getEnvCredentials, selectCredential } from './login.js';
import { resolveAssistant, type AssistantSource } from '../api/assistant.js';

/** 已通过鉴权后的运行时上下文，供命令层发起 API 调用 */
export interface AuthContext {
    client: ZentaoClient;
    profile: Profile;
}

/**
 * An explicitly selected profile overrides all other credential sources.
 * Otherwise, prefer complete environment credentials, then the current saved
 * profile. Throw E1006 when the selected source has no usable credentials.
 * Environment credentials never access local profiles, and authentication
 * never persists credentials or changes the saved default profile.
 */
export function resolveAuthSource(profile?: Profile | string) {
    if (typeof profile === 'string') {
        const selected = findProfileByKey(profile);
        if (!selected) throw new ZentaoError('E1007');
        profile = selected;
    }
    const env = getEnvCredentials();
    if (!profile && Object.values(env).some(Boolean) && !(env.url && env.account && (env.token || env.password))) {
        throw new ZentaoError('E1001', {}, { reason: 'incomplete_environment' });
    }
    if (!profile && env.url && env.account && (env.token || env.password)) {
        return {
            source: 'environment' as const,
            server: normalizeServerUrl(env.url), account: env.account,
            token: env.token, password: env.password,
        };
    }

    const currentProfile = profile ?? getCurrentProfile();
    if (currentProfile?.token) {
        return {
            source: 'profile' as const,
            server: currentProfile.server, account: currentProfile.account,
            token: currentProfile.token, profile: currentProfile,
        };
    }
    throw new ZentaoError('E1006');
}

/** Resolve credentials first; only environment password authentication requires a login request. */
export async function ensureAuth(options?: { insecure?: boolean; timeout?: number; profile?: Profile | string; preferPassword?: boolean; signal?: AbortSignal; assistant?: string; assistantSource?: AssistantSource },
    source?: ReturnType<typeof resolveAuthSource>): Promise<AuthContext> {
    const signal = options?.signal ?? commandSignal();
    if (signal?.aborted) throw new ZentaoError('E5003');
    const auth = source ?? resolveAuthSource(options?.profile);
    const config = auth.source === 'profile' ? getProfileConfig(auth.profile) : undefined;
    const clientOpts = {
        insecure: options?.insecure ?? config?.insecure,
        timeout: options?.timeout ?? config?.timeout,
        actionAssistant: resolveAssistant(options?.assistant, config?.autoAssistant, options?.assistantSource),
    };
    if (auth.source === 'environment') {
        const { server, account } = auth;
        const credential = selectCredential(auth, options?.preferPassword);
        if (credential.type === 'token') {
            return {
                client: withRequestSignal(createClient(server, credential.value, clientOpts), signal),
                profile: buildProfile(server, account, credential.value),
            };
        }

        const result = await login(server, account, credential.value, { ...clientOpts, signal });
        return {
            client: withRequestSignal(result.client, signal),
            profile: buildProfile(server, account, result.token, result.serverConfig, result.user),
        };
    }

    return {
        client: withRequestSignal(createClient(auth.server, auth.token, clientOpts), signal),
        profile: auth.profile,
    };
}

/**
 * Re-login with environment credentials when a saved profile token has
 * expired (E1004). Fires only when ZENTAO_URL/ZENTAO_ACCOUNT/ZENTAO_PASSWORD
 * are all present and identify the same server and account as the profile;
 * the refreshed token is persisted back into the saved profile.
 */
export async function tryReauth(profile: Profile, options?: { insecure?: boolean; timeout?: number; signal?: AbortSignal; assistant?: string; assistantSource?: AssistantSource }): Promise<AuthContext | undefined> {
    const env = getEnvCredentials();
    if (!env.url || !env.account || !env.password) return undefined;
    let server: string;
    try {
        server = normalizeServerUrl(env.url);
    } catch {
        return undefined;
    }
    if (server !== normalizeServerUrl(profile.server) || env.account !== profile.account) return undefined;
    const signal = options?.signal ?? commandSignal();
    const result = await login(profile.server, profile.account, env.password, {
        insecure: options?.insecure,
        timeout: options?.timeout,
        signal,
        actionAssistant: resolveAssistant(options?.assistant, undefined, options?.assistantSource),
    });
    const refreshed = buildProfile(profile.server, profile.account, result.token, result.serverConfig, result.user);
    // Persist only over a saved profile that still holds the expired token: an
    // environment-synthesized profile has nothing to save, and a profile another
    // session already refreshed must not be overwritten with our older view.
    const saved = getProfile(profile.account, profile.server);
    if (saved && saved.token === profile.token) saveProfile(refreshed);
    else if (!saved) { /* env-synthesized context: keep the refresh in-memory only */ }
    return {
        client: withRequestSignal(result.client, signal),
        profile: refreshed,
    };
}

/**
 * Run a command with one transparent retry on an expired profile token (E1004):
 * re-login once with matching environment credentials and rerun the command
 * with the refreshed context. The canonical single implementation for every
 * CLI execution path (bare-ID shorthand, file download, module actions).
 */
export async function withReauth<T>(
    context: AuthContext,
    options: { insecure?: boolean; timeout?: number; signal?: AbortSignal; assistant?: string; assistantSource?: AssistantSource },
    run: (client: AuthContext['client'], profile: Profile) => Promise<T>,
): Promise<T> {
    try {
        return await run(context.client, context.profile);
    } catch (error) {
        if (error instanceof ZentaoError && error.code === '1004') {
            const reauthed = await tryReauth(context.profile, options);
            if (reauthed) return run(reauthed.client, reauthed.profile);
        }
        throw error;
    }
}
