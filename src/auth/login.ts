import { brandText } from '../brand.js';
import { findCurrentUser, supportsCurrentUserProfile } from './user.js';
import { ZentaoClient, createClient, getServerConfig, withRequestSignal, type ClientOptions } from '../api/index.js';
import type { ServerConfig } from '../types/index.js';
import { ZentaoError, mapSdkError } from '../errors.js';
import { normalizeServerUrl } from '../config/store.js';
import { readFileSync, statSync } from 'node:fs';

/** 密码登录成功后的结果 */
export interface LoginResult {
    client: ZentaoClient;
    token: string;
    user?: Record<string, unknown>;
    serverConfig?: ServerConfig;
}

/** 从环境变量读取的凭证片段（任一字段可能缺失） */
export interface EnvCredentials {
    url?: string;
    account?: string;
    password?: string;
    token?: string;
}

/** Choose between credentials supplied by the same source. */
export function selectCredential({ password, token }: Pick<EnvCredentials, 'password' | 'token'>, preferPassword = false) {
    if (password && (preferPassword || !token)) return { type: 'password' as const, value: password };
    if (token) return { type: 'token' as const, value: token };
    throw new ZentaoError('E1001');
}

/** Authenticate with a password and retrieve the current user's profile. */
export async function login(
    serverUrl: string,
    account: string,
    password: string,
    options?: ClientOptions & { signal?: AbortSignal },
): Promise<LoginResult> {
    const client = createClient(serverUrl, undefined, options);
    const attempt = withRequestSignal(client, options?.signal);
    let token: string;
    try {
        token = await attempt.login(account, password);
    } catch (error) {
        const mapped = mapSdkError(error);
        // Network failures carry no server context; the caller's serverUrl is
        // the only source for the E1002 message, which otherwise renders empty.
        if (mapped instanceof ZentaoError && mapped.code === '1002') {
            throw new ZentaoError('E1002', { url: serverUrl }, mapped.details);
        }
        throw mapped;
    }

    let user: Record<string, unknown> | undefined;
    const serverConfig = await getServerConfig(attempt);
    try {
        ({ user } = await findCurrentUser(attempt, account));
    } catch (error) {
        // Legacy deployments may restrict directory access even after a successful login.
        if (supportsCurrentUserProfile(serverConfig.version)) throw mapSdkError(error);
    }

    if (options?.signal?.aborted) throw new ZentaoError('E5003');
    return { client, token, user, serverConfig };
}

/** Verify the token owner's identity, or look up the provided account on legacy servers. */
export async function verifyToken(
    client: ZentaoClient,
    account: string,
): Promise<{ serverConfig: ServerConfig; user?: Record<string, unknown> }> {
    try {
        const serverConfig = await getServerConfig(client);
        const { user, hadUsers } = await findCurrentUser(client, account);
        if (!hadUsers) throw new ZentaoError('E1004');
        return { serverConfig, user };
    } catch (error) {
        throw mapSdkError(error);
    }
}

/**
 * 读取 `ZENTAO_URL` / `ZENTAO_ACCOUNT` / `ZENTAO_PASSWORD` / `ZENTAO_TOKEN`。
 *
 * 支持凭据文件（无人值守自动化场景）：设置 `ZENTAO_CREDENTIALS_FILE` 指向一个
 * 0600 权限的 KEY=VALUE 文件，可包含上述四个变量；文件值只填补未在真实
 * 环境变量中出现的字段，真实环境变量优先。文件权限过宽直接报错。
 */
export function getEnvCredentials(): EnvCredentials {
    const direct: EnvCredentials = {
        url: process.env[brandText('ZENTAO_URL')],
        account: process.env[brandText('ZENTAO_ACCOUNT')],
        password: process.env[brandText('ZENTAO_PASSWORD')],
        token: process.env[brandText('ZENTAO_TOKEN')],
    };
    const credentialsFile = process.env[brandText('ZENTAO_CREDENTIALS_FILE')];
    if (!credentialsFile?.trim()) return direct;
    let parsed: Record<string, string> = {};
    try {
        // Windows simulates POSIX modes (0o666 writable / 0o444 read-only), so the
        // group/other gate is POSIX-only; a real 0700 (owner-execute) is also fine.
        const mode = statSync(credentialsFile).mode & 0o777;
        if (process.platform !== 'win32' && (mode & 0o077)) {
            throw new ZentaoError('E2009', {
                option: 'ZENTAO_CREDENTIALS_FILE',
                reason: `凭据文件权限过宽 (${mode.toString(8)})，仅允许属主读写，请执行 chmod 600 ${credentialsFile}`,
            });
        }
        parsed = Object.fromEntries(
            readFileSync(credentialsFile, 'utf8')
                .split(/\r?\n/)
                .map(line => line.match(/^\s*(ZENTAO_(?:URL|ACCOUNT|PASSWORD|TOKEN))=(.*)\s*$/))
                .filter((match): match is RegExpMatchArray => match !== null)
                .map(match => [match[1], match[2]]),
        );
    } catch (error) {
        if (error instanceof ZentaoError) throw error;
        throw new ZentaoError('E2009', {
            option: 'ZENTAO_CREDENTIALS_FILE',
            reason: `无法读取凭据文件: ${credentialsFile}`,
        }, error instanceof Error ? error.message : error);
    }
    // Never mix credentials across sources: env-supplied identity plus file-supplied
    // secrets can send the file's secrets to a server (or account) they belong to
    // someone else. Secrets from the file require the file to pin the identity.
    const fileHasSecret = parsed.ZENTAO_PASSWORD !== undefined || parsed.ZENTAO_TOKEN !== undefined;
    const envUrl = direct.url ? normalizeServerUrl(direct.url) : undefined;
    const fileUrl = parsed.ZENTAO_URL ? normalizeServerUrl(parsed.ZENTAO_URL) : undefined;
    if ((envUrl && fileUrl && envUrl !== fileUrl)
        || (direct.account && parsed.ZENTAO_ACCOUNT && direct.account !== parsed.ZENTAO_ACCOUNT)
        || (fileHasSecret && envUrl && !fileUrl)) {
        throw new ZentaoError('E2009', {
            option: 'ZENTAO_CREDENTIALS_FILE',
            reason: '凭据文件与环境变量的服务器地址或账号不一致（或文件未固定服务器），已拒绝合并，避免把凭据发送到错误的服务器；请统一来源后重试',
        });
    }
    return {
        url: direct.url ?? parsed.ZENTAO_URL,
        account: direct.account ?? parsed.ZENTAO_ACCOUNT,
        password: direct.password ?? parsed.ZENTAO_PASSWORD,
        token: direct.token ?? parsed.ZENTAO_TOKEN,
    };
}
