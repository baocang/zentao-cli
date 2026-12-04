import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ZentaoClient } from '../src/api/index';
import { handleModuleCommand } from '../src/commands/module-handler';
import { DEFAULT_CONFIG } from '../src/config/defaults';
import { applyRegistryExtensions } from '../src/modules/extensions';
import { executeModuleCommand } from '../src/modules/executor';
import { getModule } from '../src/modules/helper.js';
import { mockProfile } from './helpers';
import { createMcpTestClient, toolData } from './mcp-helpers.js';

// Extensions must be applied before reading the registry below.
applyRegistryExtensions();

interface CapturedRequest {
    path: string;
    options: { method?: string; query?: unknown; body?: unknown };
}

function mockClient(handler: (req: CapturedRequest) => unknown, version = '22.5') {
    const requests: CapturedRequest[] = [];
    const client = {
        getZentaoConfig: async () => ({ version }),
        async request(path: string, options: CapturedRequest['options']) {
            const captured = { path, options };
            requests.push(captured);
            return handler(captured);
        },
    } as unknown as ZentaoClient;
    return { client, requests };
}

async function captureConsoleLog(fn: () => Promise<void>): Promise<string> {
    const output: string[] = [];
    const originalLog = console.log;
    console.log = (...args: unknown[]) => {
        output.push(args.map(String).join(' '));
    };
    try {
        await fn();
    } finally {
        console.log = originalLog;
    }
    return output.join('\n');
}

const BUG = { id: 16769, title: '80-领料申请-创建的领料单，交易类型错误', status: 'closed' };

const ACTIONS_FIXTURE = [
    { id: 1, action: 'opened', actor: 'cj0188', date: '2025-06-26 17:31:12', comment: '', history: [] },
    {
        id: 2,
        action: 'resolved',
        actor: 'hexiaoyan',
        date: '2025-06-30 11:19:00',
        comment: '<p>已修复 <strong>交易类型</strong></p>',
        history: [{ field: 'status', old: 'active', new: 'resolved' }],
    },
];

/** Same records after the CLI's HTML→Markdown conversion (converted output paths). */
const ACTIONS_CONVERTED = ACTIONS_FIXTURE.map(entry => ({
    ...entry,
    comment: entry.comment ? '已修复 **交易类型**' : entry.comment,
}));

const EMBED_MODULES: Array<{ module: string; path: string; idKey: string; objectKey: string }> = [
    { module: 'bug', path: '/bugs', idKey: 'bugID', objectKey: 'bug' },
    { module: 'task', path: '/tasks', idKey: 'taskID', objectKey: 'task' },
    { module: 'story', path: '/stories', idKey: 'storyID', objectKey: 'story' },
    { module: 'testcase', path: '/testcases', idKey: 'caseID', objectKey: 'testcase' },
    { module: 'testtask', path: '/testtasks', idKey: 'testtaskID', objectKey: 'testtask' },
    { module: 'feedback', path: '/feedbacks', idKey: 'feedbackID', objectKey: 'feedback' },
    { module: 'build', path: '/builds', idKey: 'buildID', objectKey: 'build' },
    { module: 'release', path: '/releases', idKey: 'releaseID', objectKey: 'release' },
    { module: 'productplan', path: '/productplans', idKey: 'planID', objectKey: 'productplan' },
];

describe('embedded action history in get results', () => {
    test('detail get actions use a function getter; history keeps its actions-only string getter', () => {
        for (const entry of EMBED_MODULES) {
            const get = getModule(entry.module)!.actions.find(action => action.name === 'get')!;
            expect(typeof get.resultGetter).toBe('function');
            const history = getModule(entry.module)!.actions.find(action => action.name === 'history')!;
            expect(history.resultGetter).toBe('actions');
        }
    });

    test('bug get returns the object together with the embedded actions in one request', async () => {
        const { client, requests } = mockClient(() => ({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE }));
        const result = await executeModuleCommand(client, getModule('bug')!, 'get', { bugID: 16769 }, {}, DEFAULT_CONFIG);
        expect(result.isList).toBe(false);
        expect(result.data).toEqual({ ...BUG, actions: ACTIONS_CONVERTED });
        expect(requests).toHaveLength(1);
        expect(requests[0]!.path).toBe('/bugs/16769');
        expect(requests[0]!.options.method).toBe('GET');
    });

    test.each(EMBED_MODULES.map(({ module, path, idKey, objectKey }) => [module, path, idKey, objectKey]))(
        '%s get re-attaches the detail response actions array',
        async (module, path, idKey, objectKey) => {
            const object = { id: 7, name: `对象${7}` };
            const { client, requests } = mockClient(() => ({ status: 'success', [objectKey]: object, actions: ACTIONS_FIXTURE }));
            const result = await executeModuleCommand(client, getModule(module)!, 'get', { [idKey]: 7 }, {}, DEFAULT_CONFIG);
            expect(result.data).toEqual({ ...object, actions: ACTIONS_CONVERTED });
            expect(requests).toHaveLength(1);
            expect(requests[0]!.path).toBe(`${path}/7`);
            expect(requests[0]!.options.method).toBe('GET');
        },
    );

    test('responses without an actions key keep their exact shape', async () => {
        const { client } = mockClient(() => ({ status: 'success', bug: BUG }));
        const result = await executeModuleCommand(client, getModule('bug')!, 'get', { bugID: 16769 }, {}, DEFAULT_CONFIG);
        expect(result.data).toEqual(BUG);
        expect((result.data as Record<string, unknown>).actions).toBeUndefined();
    });

    test('--pick returns only the picked fields and drops the embedded actions', async () => {
        const { client } = mockClient(() => ({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE }));
        const result = await executeModuleCommand(client, getModule('bug')!, 'get', { bugID: 16769 }, { pick: 'id,title' }, DEFAULT_CONFIG);
        expect(result.data).toEqual({ id: 16769, title: BUG.title });
        expect(result.fields).toEqual(['id', 'title']);
    });

    test('embedded action comments are converted with the object rich-text fields on converted output', async () => {
        const { client } = mockClient(() => ({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE }));
        const result = await executeModuleCommand(client, getModule('bug')!, 'get', { bugID: 16769 }, {}, DEFAULT_CONFIG);
        const actions = (result.data as { actions: Array<{ comment: string }> }).actions;
        expect(actions[1]!.comment).toBe('已修复 **交易类型**');
    });

    test('json output keeps embedded action comments as raw HTML unless conversion is requested', async () => {
        const { client } = mockClient(() => ({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE }));
        const result = await executeModuleCommand(client, getModule('bug')!, 'get', { bugID: 16769 }, { format: 'json' }, DEFAULT_CONFIG);
        const actions = (result.data as { actions: Array<{ comment: string }> }).actions;
        expect(actions[1]!.comment).toBe('<p>已修复 <strong>交易类型</strong></p>');
    });

    test('fallback module get stays action-free even when the server over-delivers actions', async () => {
        const { client } = mockClient(() => ({ status: 'success', product: { id: 1, name: 'Product' }, actions: ACTIONS_FIXTURE }));
        const result = await executeModuleCommand(client, getModule('product')!, 'get', { productID: 1 }, {}, DEFAULT_CONFIG);
        expect(result.data).toEqual({ id: 1, name: 'Product' });
    });

    test('fallback module history still reads the ajaxGetList endpoint', async () => {
        const { client, requests } = mockClient(() => ({
            801665: { id: 801665, action: 'opened' },
            801666: { id: 801666, action: 'commented' },
            status: 'success',
        }));
        const result = await executeModuleCommand(client, getModule('product')!, 'history', { productID: 1 }, {}, DEFAULT_CONFIG);
        expect(result.isList).toBe(true);
        expect(result.data).toEqual([{ id: 801665, action: 'opened' }, { id: 801666, action: 'commented' }]);
        expect(requests).toHaveLength(1);
        expect(requests[0]!.path).toContain('/action/ajaxGetList');
    });

    test('the history action keeps its actions-only semantics on detail modules', async () => {
        const { client, requests } = mockClient(() => ({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE }));
        const result = await executeModuleCommand(client, getModule('bug')!, 'history', { bugID: 16769 }, {}, DEFAULT_CONFIG);
        expect(result.isList).toBe(true);
        expect(result.data).toEqual(ACTIONS_CONVERTED);
        expect(requests).toHaveLength(1);
        expect(requests[0]!.path).toBe('/bugs/16769');
    });

    test('raw output bypasses the getter and preserves the full server record', async () => {
        const { client, requests } = mockClient(() => ({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE }));
        const result = await executeModuleCommand(client, getModule('bug')!, 'get', { bugID: 16769 }, { format: 'raw' }, DEFAULT_CONFIG);
        expect(result.data).toEqual({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE });
        expect(requests).toHaveLength(1);
    });

    test('markdown rendering shows a compact history section instead of a raw actions line', async () => {
        const { client } = mockClient(() => ({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE }));
        const text = await captureConsoleLog(() => handleModuleCommand(client, getModule('bug')!, 'get', { bugID: 16769 }, mockProfile, {}));
        expect(text).toContain('* id: 16769');
        expect(text).toContain('## 备注（操作与评论历史）');
        expect(text).toContain('hexiaoyan resolved: 已修复 **交易类型**');
        expect(text).toContain('变更: status: active -> resolved');
        expect(text).not.toContain('* actions:');
    });

    test('json rendering keeps the full embedded actions array in the envelope', async () => {
        const { client } = mockClient(() => ({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE }));
        const text = await captureConsoleLog(() => handleModuleCommand(client, getModule('bug')!, 'get', { bugID: 16769 }, mockProfile, { format: 'json' }));
        const parsed = JSON.parse(text);
        expect(parsed.ok).toBe(true);
        expect(parsed.data.actions).toEqual(ACTIONS_FIXTURE);
        expect(parsed.meta.resultObjectType).toBe('bug');
    });

    test('batch ids json output carries actions per target', async () => {
        const { client } = mockClient(req => ({
            status: 'success',
            bug: { ...BUG, id: Number(req.path.split('/').at(-1)) },
            actions: ACTIONS_FIXTURE,
        }));
        const text = await captureConsoleLog(() => handleModuleCommand(client, getModule('bug')!, 'get', {}, mockProfile, { ids: '1,2', format: 'json' }));
        const parsed = JSON.parse(text);
        expect(parsed.ok).toBe(true);
        expect(parsed.data).toHaveLength(2);
        expect(parsed.data[0]).toMatchObject({ objectID: 1, ok: true, meta: { resultObjectType: 'bug' } });
        expect(parsed.data[0].data.actions).toEqual(ACTIONS_FIXTURE);
        expect(parsed.data[1].data.actions).toEqual(ACTIONS_FIXTURE);
    });

    test('batch ids markdown output does not render an actions column', async () => {
        const { client } = mockClient(req => ({
            status: 'success',
            bug: { ...BUG, id: Number(req.path.split('/').at(-1)) },
            actions: ACTIONS_FIXTURE,
        }));
        const text = await captureConsoleLog(() => handleModuleCommand(client, getModule('bug')!, 'get', {}, mockProfile, { ids: '1,2' }));
        expect(text).toContain('| id | title | status | objectID |');
        expect(text).not.toContain('actions');
    });
});

describe('embedded action history end to end', () => {
    let directory: string;
    let configFile: string;
    let server: ReturnType<typeof Bun.serve>;

    beforeEach(() => {
        directory = mkdtempSync(join(tmpdir(), 'zentao-cli-history-embed-'));
        configFile = join(directory, 'config.json');
        server = Bun.serve({
            hostname: '127.0.0.1', port: 0,
            async fetch(request) {
                const url = new URL(request.url);
                if (url.searchParams.get('mode') === 'getconfig') return Response.json({ version: '22.5' });
                const path = url.pathname.replace('/api.php/v2', '');
                if (path === '/bugs/16769') return Response.json({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE });
                return Response.json({ error: 'not found' }, { status: 404 });
            },
        });
        const address = `http://127.0.0.1:${server.port}`;
        writeFileSync(configFile, JSON.stringify({
            currentProfile: `test@${address}`,
            profiles: [{ server: address, account: 'test', token: 'test-token' }],
        }));
    });

    afterEach(() => {
        server.stop(true);
        rmSync(directory, { recursive: true, force: true });
    });

    async function run(args: string[]) {
        const child = Bun.spawn({
            cmd: [process.execPath, '--no-env-file', 'src/index.ts', '--config', configFile, ...args],
            env: { ...process.env, ZENTAO_URL: '', ZENTAO_ACCOUNT: '', ZENTAO_PASSWORD: '', ZENTAO_TOKEN: '' },
            stdin: 'ignore', stdout: 'pipe', stderr: 'pipe',
        });
        const [bytes, stderr, exitCode] = await Promise.all([
            new Response(child.stdout).arrayBuffer(), new Response(child.stderr).text(), child.exited,
        ]);
        return { stdout: Buffer.from(bytes).toString(), stderr, exitCode };
    }

    test('raw format prints the unmodified server record with top-level actions', async () => {
        const result = await run(['bug', 'get', '16769', '--format=raw']);
        expect(result.exitCode, result.stderr).toBe(0);
        const parsed = JSON.parse(result.stdout);
        expect(parsed).toEqual({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE });
        expect(parsed.bug.actions).toBeUndefined();
    });

    test('json format embeds actions in the extracted object', async () => {
        const result = await run(['bug', 'get', '16769', '--format=json']);
        expect(result.exitCode, result.stderr).toBe(0);
        const parsed = JSON.parse(result.stdout);
        expect(parsed.ok).toBe(true);
        expect(parsed.data).toEqual({ ...BUG, actions: ACTIONS_FIXTURE });
    });

    test('markdown format renders the compact history section', async () => {
        const result = await run(['bug', 'get', '16769']);
        expect(result.exitCode, result.stderr).toBe(0);
        expect(result.stdout).toContain('## 备注（操作与评论历史）');
        expect(result.stdout).not.toContain('* actions:');
    });
});

test('MCP bug get embeds the actions array in structured and text content', async () => {
    const mcp = await createMcpTestClient(req => {
        const url = new URL(req.url);
        if (url.searchParams.get('mode') === 'getconfig') return Response.json({ version: '22.5' });
        if (url.pathname.endsWith('/bugs/16769')) return Response.json({ status: 'success', bug: BUG, actions: ACTIONS_FIXTURE });
        return Response.json({ error: 'not found' }, { status: 404 });
    });
    try {
        const single = await mcp.client.callTool({ name: 'zentao_bug', arguments: { action: 'get', id: 16769 } });
        expect(single.isError).not.toBe(true);
        expect((single.structuredContent as { data: { actions: unknown } }).data.actions).toEqual(ACTIONS_FIXTURE);
        expect(toolData(single).actions).toEqual(ACTIONS_FIXTURE);
    } finally {
        await mcp.close();
    }
});
