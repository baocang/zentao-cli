/**
 * Registry parity check: prove the extension contract after every upstream sync.
 *
 * 1. REMOVED = []  — extensions never delete an SDK-native action.
 * 2. CHANGED only via additive schema completion (bug create/update, project
 *    create): every original property must survive, only additions allowed.
 * 3. ADDED must equal the expected enhancement inventory exactly — nothing
 *    lost, nothing extra.
 *
 * Run: bun scripts/verify-registry-parity.ts
 */
import * as sdk from 'zentao-api';
import { applyRegistryExtensions } from '../src/modules/extensions.js';
import { getModule } from '../src/modules/helper.js';

type Action = { name: string; path: string; [key: string]: unknown };

const raw = new Map<string, Map<string, Action>>();
for (const name of sdk.getModuleNames()) {
    const actions = sdk.getModule(name)?.actions.map(a => [a.name, a as unknown as Action] as [string, Action]) ?? [];
    raw.set(name, new Map(actions));
}

applyRegistryExtensions();

/** Schema-completion extensions are allowed to add properties to SDK actions. */
const ADDITIVE_SCHEMA_WHITELIST = new Set(['bug/create', 'bug/update', 'project/create', 'story/create']);

/** Required-list tightenings backed by server behavior (22.5 rejects missing dates). */
const REQUIRED_TIGHTEN_WHITELIST = new Set(['task/create']);

/**
 * The get-embed enhancement replaces the SDK's string resultGetter with a
 * function getter that re-attaches the response's embedded `actions` array.
 * The request contract (path, method, params) must stay byte-identical.
 */
const GET_EMBED_WHITELIST = new Set(['productplan/get', 'story/get', 'bug/get', 'testcase/get', 'task/get', 'feedback/get']);

/** The full enhancement inventory: actions we add on top of the SDK. */
const EXPECTED_ADDED = new Set([
    'program/history', 'program/comment',
    'product/history', 'product/comment',
    'project/history', 'project/comment',
    'execution/history', 'execution/comment',
    'productplan/history', 'productplan/comment',
    'story/history', 'story/comment',
    'epic/review', 'epic/history', 'epic/comment',
    'requirement/review', 'requirement/history', 'requirement/comment',
    'bug/assignto', 'bug/history', 'bug/comment',
    'testcase/history', 'testcase/comment',
    'task/pause', 'task/cancel', 'task/restart', 'task/assignto',
    'task/recordestimate', 'task/effort', 'task/editeffort', 'task/deleteeffort',
    'task/history', 'task/comment',
    'feedback/assignto', 'feedback/history', 'feedback/comment',
    'ticket/assignto', 'ticket/history', 'ticket/comment',
    'build/get', 'build/history', 'build/comment',
    'testtask/get', 'testtask/history', 'testtask/comment',
    'release/get', 'release/history', 'release/comment',
]);

const removed: string[] = [];
const changed: string[] = [];
const added: string[] = [];

for (const [mod, actions] of raw) {
    const after = getModule(mod);
    if (!after) { removed.push(...[...actions.keys()].map(n => `${mod}/${n} (module gone)`)); continue; }
    for (const [name, action] of actions) {
        const now = after.actions.find(a => a.name === name);
        if (!now) { removed.push(`${mod}/${name}`); continue; }
        if (JSON.stringify(now) === JSON.stringify(action)) continue;
        const key = `${mod}/${name}`;
        if (ADDITIVE_SCHEMA_WHITELIST.has(key)) {
            // Allowed only if purely additive: every original property survives.
            const beforeProps = (action as { requestBody?: { schema?: { properties?: Record<string, unknown> } } }).requestBody?.schema?.properties ?? {};
            const afterProps = (now as { requestBody?: { schema?: { properties?: Record<string, unknown> } } }).requestBody?.schema?.properties ?? {};
            const dropped = Object.keys(beforeProps).filter(k => !(k in afterProps));
            if (dropped.length) changed.push(`${key} dropped properties: ${dropped.join(',')}`);
            continue;
        }
        if (REQUIRED_TIGHTEN_WHITELIST.has(key)) {
            const beforeProps = Object.keys((action as { requestBody?: { schema?: { properties?: Record<string, unknown> } } }).requestBody?.schema?.properties ?? {});
            const afterProps = Object.keys((now as { requestBody?: { schema?: { properties?: Record<string, unknown> } } }).requestBody?.schema?.properties ?? {});
            const droppedProps = beforeProps.filter(k => !afterProps.includes(k));
            const beforeRequired = (action as { requestBody?: { schema?: { required?: string[] } } }).requestBody?.schema?.required ?? [];
            const afterRequired = (now as { requestBody?: { schema?: { required?: string[] } } }).requestBody?.schema?.required ?? [];
            const loosened = beforeRequired.filter(r => !afterRequired.includes(r));
            if (droppedProps.length || loosened.length) changed.push(`${key} dropped props ${droppedProps} or loosened required ${loosened}`);
            continue;
        }
        if (GET_EMBED_WHITELIST.has(key)) {
            const before = action as { path?: string; method?: string; params?: unknown; minVersion?: unknown };
            const afterAction = now as { path?: string; method?: string; params?: unknown; minVersion?: unknown };
            const requestContract = (a: { path?: string; method?: string; params?: unknown; minVersion?: unknown }) =>
                JSON.stringify([a.path, a.method, a.params, a.minVersion]);
            if (requestContract(before) !== requestContract(afterAction)) changed.push(`${key} request contract changed`);
            continue;
        }
        changed.push(key);
    }
    for (const a of after.actions) {
        if (!actions.has(a.name)) added.push(`${mod}/${a.name}`);
    }
}

const expectedMissing = [...EXPECTED_ADDED].filter(key => !added.includes(key));
const unexpectedAdded = added.filter(key => !EXPECTED_ADDED.has(key));

let failed = false;
if (removed.length) { console.error(`REMOVED SDK actions (${removed.length}):`, removed.join(', ')); failed = true; }
if (changed.length) { console.error(`MUTATED SDK actions (${changed.length}):`, changed.join(', ')); failed = true; }
if (expectedMissing.length) { console.error(`LOST enhancements (${expectedMissing.length}):`, expectedMissing.join(', ')); failed = true; }
if (unexpectedAdded.length) { console.error(`UNEXPECTED additions (${unexpectedAdded.length}):`, unexpectedAdded.join(', ')); failed = true; }

console.log(`Registry parity: ${raw.size} modules, SDK-native ${[...raw.values()].reduce((n, m) => n + m.size, 0)} actions, enhancements ${added.length} (expected ${EXPECTED_ADDED.size}).`);
if (failed) process.exit(1);
console.log('PARITY OK: upstream actions intact and unmutated, enhancement inventory complete.');
