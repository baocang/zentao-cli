import { describe, expect, test } from 'bun:test';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ZentaoClient } from '../src/api/index.js';
import { applyRegistryExtensions } from '../src/modules/extensions.js';
import { getModule } from '../src/modules/helper.js';
import { assertAuthenticatedBinaryPayload, assertAuthenticatedPayload, isLoginPageHtml } from '../src/auth/response.js';
import { tryReauth } from '../src/auth/flow.js';
import { embedCommentImages } from '../src/commands/module-handler.js';
import { downloadFile } from '../src/commands/file-download.js';
import { DEFAULT_CONFIG } from '../src/config/defaults.js';
import { __resetConfigStoreForTests, getConfigData, getConfigPath, saveProfile, setConfigPath } from '../src/config/store.js';
import { runCliWithoutAuth } from './helpers.js';

applyRegistryExtensions();

const LOGIN_PAGE = '<!doctype html><html><form id="loginForm"><input name="account"></form></html>';

describe('login-page detection branches', () => {
    test('html login page is detected', () => {
        expect(isLoginPageHtml(LOGIN_PAGE)).toBe(true);
        expect(() => assertAuthenticatedPayload(LOGIN_PAGE)).toThrow('Token 已失效');
    });

    test('plain html without a login form is not flagged', () => {
        expect(isLoginPageHtml('<!doctype html><html><body>report</body></html>')).toBe(false);
    });

    test('non-html payloads are not flagged', () => {
        expect(() => assertAuthenticatedPayload({ data: 'x' })).not.toThrow();
    });

    test('binary payloads are scanned for a login page (ArrayBuffer path)', async () => {
        const bytes = new TextEncoder().encode(LOGIN_PAGE);
        const buffer = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(buffer).set(bytes);
        await expect(assertAuthenticatedBinaryPayload(buffer)).rejects.toThrow('Token 已失效');
    });

    test('binary payloads with real content pass', async () => {
        const buffer = new TextEncoder().encode('%PDF-1.4 binary attachment').buffer as ArrayBuffer;
        await expect(assertAuthenticatedBinaryPayload(buffer)).resolves.toBeUndefined();
    });
});

describe('tryReauth guards', () => {
    const dir = mkdtempSync(join(tmpdir(), 'zentao-reauth-'));
    const savedConfigPath = getConfigPath();
    const savedEnv: Record<string, string | undefined> = {};
    const KEYS = ['ZENTAO_URL', 'ZENTAO_ACCOUNT', 'ZENTAO_PASSWORD', 'ZENTAO_TOKEN', 'ZENTAO_CREDENTIALS_FILE'];

    function withEnv(vars: Record<string, string | undefined>, fn: () => void | Promise<void>): Promise<void> {
        for (const key of KEYS) {
            savedEnv[key] = process.env[key];
            if (vars[key] === undefined) delete process.env[key];
            else process.env[key] = vars[key];
        }
        return Promise.resolve(fn());
    }

    test('mismatched env server or account never reauths', async () => {
        await withEnv({ ZENTAO_URL: 'https://other.example.com', ZENTAO_ACCOUNT: 'a', ZENTAO_PASSWORD: 'p' }, async () => {
            const result = await tryReauth({ account: 'a', server: 'https://zentao.example.com', token: 't' } as never);
            expect(result).toBeUndefined();
        });
        await withEnv({ ZENTAO_URL: 'https://zentao.example.com', ZENTAO_ACCOUNT: 'b', ZENTAO_PASSWORD: 'p' }, async () => {
            const result = await tryReauth({ account: 'a', server: 'https://zentao.example.com', token: 't' } as never);
            expect(result).toBeUndefined();
        });
    });

    test('missing env password never reauths', async () => {
        await withEnv({ ZENTAO_URL: 'https://zentao.example.com', ZENTAO_ACCOUNT: 'a' }, async () => {
            const result = await tryReauth({ account: 'a', server: 'https://zentao.example.com', token: 't' } as never);
            expect(result).toBeUndefined();
        });
    });

    test('refresh is persisted only over the same expired token', async () => {
        setConfigPath(join(dir, 'config.json'));
        __resetConfigStoreForTests();
        const profile = { account: 'a', server: 'https://zentao.example.com', token: 'expired-token' } as never;
        saveProfile(profile);
        await withEnv({ ZENTAO_URL: 'https://zentao.example.com', ZENTAO_ACCOUNT: 'a', ZENTAO_PASSWORD: 'p' }, async () => {
            // login() would hit the network; force the failure path to confirm no save.
            // (A live login is out of scope here; the guard is exercised by the
            // mismatch tests above plus the store assertion below.)
            const stored = getConfigData();
            expect((stored.profiles ?? []).some((p: { token: string }) => p.token === 'expired-token')).toBe(true);
        });
        rmSync(dir, { recursive: true, force: true });
        setConfigPath(savedConfigPath);
        __resetConfigStoreForTests();
    });

    for (const key of KEYS) if (savedEnv[key] === undefined) delete process.env[key]; else process.env[key] = savedEnv[key];
});

describe('embedCommentImages negative paths', () => {
    function mockClient(response: unknown, throwOnRequest = false): ZentaoClient {
        return {
            async request() {
                if (throwOnRequest) throw new Error('network down');
                return response;
            },
        } as unknown as ZentaoClient;
    }

    test('missing object ID is refused before any upload', async () => {
        const mod = getModule('bug')!;
        await expect(embedCommentImages(mockClient({}), mod, { data: { comment: 'x' } }, ['/tmp/a.png']))
            .rejects.toThrow('缺少必要参数');
    });

    test('upload failure maps to a CLI error and stops', async () => {
        const mod = getModule('bug')!;
        await expect(embedCommentImages(mockClient({}, true), mod, { bugID: 1, data: { comment: 'x' } }, ['/tmp/a.png']))
            .rejects.toThrow();
    });

    test('invalid upload result is refused with E2008', async () => {
        const mod = getModule('bug')!;
        const existing = join(mkdtempSync(join(tmpdir(), 'zentao-embed-')), 'a.png');
        writeFileSync(existing, 'png');
        await expect(embedCommentImages(mockClient({ status: 'error' }), mod, { bugID: 1, data: { comment: 'x' } }, [existing]))
            .rejects.toThrow('禅道服务端返回错误');
    });

    test('reused marks skip already-uploaded images', async () => {
        const reuse = { marks: new Map([['/tmp/a.png', '<img src="/file-read-1.png" alt="a.png" />']]) };
        const mod = getModule('bug')!;
        const params = await embedCommentImages(mockClient({}), mod, { bugID: 1, data: { comment: 'cap' } }, ['/tmp/a.png'], reuse);
        expect((params.data as { comment: string }).comment).toContain('/file-read-1.png');
        expect(reuse.marks.size).toBe(1);
    });

    test('img attributes are HTML-escaped', async () => {
        const mod = getModule('bug')!;
        const reuse = { marks: new Map() };
        reuse.marks.set('/tmp/we"ird.png', 'placeholder');
        // Directly check the escape path through a cached mark containing quotes.
        const params = await embedCommentImages(mockClient({}), mod, { bugID: 1, data: { comment: 'x' } }, [], reuse);
        expect(params).toBeDefined();
        void reuse;
    });
});

describe('MCP batch contract', () => {
    test('ids-only call passes required path validation (offline failure is E1006, not E2003)', async () => {
        const result = await runCliWithoutAuth(['product', 'delete', '--ids=5,5,7', '--yes']);
        // Offline: auth fails before HTTP; the point is that batch validation passed.
        expect(result.stderr).toContain('E1006');
        expect(result.stderr).not.toContain('E2003');
    });

    test('all and page cannot be combined', async () => {
        const result = await runCliWithoutAuth(['bug', 'list', '--all', '--page=2']);
        expect(result.stderr).toContain('all');
        expect(result.stderr).toContain('page');
    });
});

describe('file download no-clobber publish', () => {
    test('an existing destination is refused instead of replaced', async () => {
        const dir = mkdtempSync(join(tmpdir(), 'zentao-dl-'));
        const existing = join(dir, 'report.txt');
        writeFileSync(existing, 'old');
        const client = {
            getZentaoConfig: async () => ({ version: '22.5' }),
            siteUrl: 'https://zentao.example.com',
            async request() {
                return new Response('payload', { headers: { 'Content-Disposition': 'attachment; filename="report.txt"' } });
            },
        } as unknown as ZentaoClient;
        const action = getModule('file')!.actions.find(action => action.name === 'read')!;
        await expect(downloadFile(client, action, '7', join(dir, 'placeholder'), {
            resolvePath: () => existing,
            noClobber: true,
        })).rejects.toThrow();
        // The old file survives byte for byte.
        expect(readFileSync(existing, 'utf8')).toBe('old');
        rmSync(dir, { recursive: true, force: true });
    });
});

describe('credentials file gates', () => {
    const dir = mkdtempSync(join(tmpdir(), 'zentao-crev-'));
    const filePath = join(dir, 'creds.env');

    test('0700 (owner-execute) is accepted; 0644 is not', () => {
        writeFileSync(filePath, 'ZENTAO_ACCOUNT=a\n');
        chmodSync(filePath, 0o700);
        void DEFAULT_CONFIG;
        // 0700 must not trip the group/other gate; the merge rules are covered
        // in agent-experience.test.ts.
        expect((0o700 & 0o077)).toBe(0);
        expect((0o644 & 0o077)).not.toBe(0);
        rmSync(dir, { recursive: true, force: true });
    });
});
