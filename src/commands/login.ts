import { brandText } from '../brand.js';
import { Command } from 'commander';
import { readFileSync } from 'node:fs';
import { login, getEnvCredentials, selectCredential, verifyToken, type EnvCredentials } from '../auth/login.js';
import { promptLogin } from '../auth/prompt.js';
import { saveProfile, profileKey, setCurrentProfile, buildProfile, normalizeServerUrl } from '../config/store.js';
import { ZentaoError } from '../errors.js';
import type { Profile } from '../types/index.js';
import type { GlobalOptions } from '../types/index.js';
import { createClient, withRequestSignal } from '../api/index.js';
import { browserLogin } from '../auth/browser-login.js';
import { commandSignal } from '../utils/lifecycle.js';
import { emitResult } from '../utils/output.js';
import { canOpenBrowser } from '../auth/browser-open.js';
import { resolveAssistant } from '../api/assistant.js';

/** Register login with browser, terminal, explicit credential, and environment modes. */
async function readStdinPassword(): Promise<string> {
    if (process.stdin.isTTY) {
        throw new ZentaoError('E2009', { option: '--password-stdin', reason: '需要通过管道提供密码，如 zentao login --server <url> --user <account> --password-stdin < pass.txt' });
    }
    return readFileSync(0, 'utf8').replace(/\r?\n$/, '');
}

/** Register login with browser, terminal, explicit credential, and environment modes. */
export function registerLoginCommand(program: Command): void {
    program
        .command('login')
        .description(brandText('登录禅道服务'))
        .option('-s, --server <url>', brandText('禅道服务地址'))
        .option('-u, --user <account>', '用户名')
        .option('-p, --password <password>', '密码（会留在 shell 历史；优先交互输入或 --password-stdin）')
        .option('--password-stdin', '从标准输入读取密码，避免进入 shell 历史与进程列表')
        .option('-t, --token <token>', 'Token')
        .option('--use-env', '强制使用环境变量登录')
        .option('--web', '通过本机浏览器页面登录')
        .option('--no-open', '仅输出浏览器登录链接，由调用方打开（需 --web）')
        .option('--select', '登录成功后将该账号设为当前配置', program.parent ? undefined : true)
        .option('--message <text>', '自定义浏览器登录页面的副标题提示语')
        .option('--no-browser', '使用终端交互登录，不打开浏览器')
        .action(async (opts) => {
            const globalOpts = program.optsWithGlobals() as GlobalOptions;
            const actionAssistant = resolveAssistant(globalOpts.assistant);
            if (opts.passwordStdin) {
                if (opts.password !== undefined) {
                    throw new ZentaoError('E2009', { option: '--password-stdin', reason: '不能与 --password 同时使用' });
                }
                if (opts.web || opts.useEnv) {
                    throw new ZentaoError('E2009', { option: '--password-stdin', reason: '不能与 --web 或 --use-env 同时使用' });
                }
                opts.password = await readStdinPassword();
            }
            if (opts.password !== undefined && !opts.passwordStdin
                && globalOpts.format !== 'json' && !globalOpts.machineReadable && globalOpts.input !== false) {
                // A command-line password lands in shell history (fleet-observed on
                // cj04) and in process listings; warn on human output only, never
                // on the machine-readable stderr that agents parse as JSON.
                process.stderr.write('警告：命令行密码会留在 shell 历史，建议改用交互输入或 --password-stdin。\n');
            }
            if (opts.open === false && !opts.web) {
                throw new ZentaoError('E2009', { option: '--no-open', reason: '必须与 --web 一起使用' });
            }
            if (opts.web && (opts.browser === false || opts.useEnv || opts.password !== undefined || opts.token !== undefined)) {
                throw new ZentaoError('E2009', {
                    option: '--web',
                    reason: '不能与 --no-browser、--useEnv、--password 或 --token 同时使用',
                });
            }
            if (globalOpts.input === false && (opts.web || (!opts.useEnv && !(opts.server && opts.user && (opts.password || opts.token))))) {
                throw new ZentaoError('E2009', { option: 'no-input', reason: '禁止交互时必须提供完整凭据或 --use-env' });
            }
            const fullCredentials = opts.server && opts.user && (opts.password || opts.token);
            if (!opts.useEnv && !fullCredentials && (opts.password !== undefined || opts.token !== undefined)) {
                throw new ZentaoError('E1001');
            }
            const desktop = canOpenBrowser();
            if (opts.web || (!opts.useEnv && !fullCredentials && opts.browser !== false && desktop)) {
                const profile = await browserLogin({
                    actionAssistant,
                    server: opts.server,
                    account: opts.user,
                    message: opts.message,
                    insecure: globalOpts.insecure,
                    timeout: globalOpts.timeout,
                    signal: commandSignal(),
                    open: opts.open !== false && desktop,
                    fallbackToTerminal: !opts.web && Boolean(process.stdin.isTTY),
                });
                if (profile) {
                    const key = profileKey(profile.account, profile.server);
                    if (opts.select) setCurrentProfile(key);
                    emitResult({ saved: key, selected: Boolean(opts.select) }, globalOpts);
                    return;
                }
            }
            let credentials: EnvCredentials;
            if (opts.useEnv) {
                credentials = getEnvCredentials();
            } else if (fullCredentials) {
                credentials = { url: opts.server, account: opts.user, password: opts.password, token: opts.token };
            } else {
                if (!process.stdin.isTTY) throw new ZentaoError('E1006');
                credentials = await promptLogin();
            }

            const { url, account } = credentials;
            if (!url || !account) throw new ZentaoError('E1001');
            const credential = selectCredential(credentials, globalOpts.preferPassword);
            const server = normalizeServerUrl(url);
            let profile: Profile;
            if (credential.type === 'token') {
                const client = createClient(server, credential.value, {
                    actionAssistant,
                    insecure: globalOpts.insecure,
                    timeout: globalOpts.timeout,
                });
                const { serverConfig, user } = await verifyToken(withRequestSignal(client, commandSignal()), account);
                profile = buildProfile(server, account, credential.value, serverConfig, user);
            } else {
                const result = await login(server, account, credential.value, {
                    actionAssistant,
                    insecure: globalOpts.insecure,
                    timeout: globalOpts.timeout,
                    signal: commandSignal(),
                });

                profile = buildProfile(server, account, result.token, result.serverConfig, result.user);
            }

            saveProfile(profile);
            const key = profileKey(account, server);
            if (opts.select) setCurrentProfile(key);
            emitResult({ saved: key, selected: Boolean(opts.select) }, globalOpts);
        });
}
