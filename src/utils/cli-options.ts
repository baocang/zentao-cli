import { ZentaoError } from '../errors.js';
import type { ModuleActionOptions } from '../types/index.js';

type OptionKind = 'string' | 'stringArray' | 'boolean' | 'number' | 'markdown';

/**
 * The keys `--options` JSON may set, with the shape each must have. Control
 * fields that cannot come from JSON (`resolvePath`, `signal`) are absent, so
 * they are rejected as unknown keys instead of being injectable.
 */
const OPTION_SPEC: Record<string, OptionKind> = {
    assistant: 'string',
    profile: 'string',
    format: 'string',
    config: 'string',
    color: 'string',
    output: 'string',
    ids: 'string',
    maxItems: 'string',
    pick: 'string',
    sort: 'string',
    searchFields: 'string',
    page: 'string',
    recPerPage: 'string',
    data: 'string',
    filter: 'stringArray',
    search: 'stringArray',
    preferPassword: 'boolean',
    input: 'boolean',
    quiet: 'boolean',
    insecure: 'boolean',
    all: 'boolean',
    yes: 'boolean',
    batchFailFast: 'boolean',
    htmlToMarkdown: 'boolean',
    machineReadable: 'boolean',
    timeout: 'number',
    deadline: 'number',
    markdown: 'markdown',
};

function invalidOption(key: string, reason: string): never {
    throw new ZentaoError('E2009', { option: `--options.${key}`, reason });
}

function validateParsedOption(key: string, value: unknown): unknown {
    const kind = OPTION_SPEC[key];
    if (!kind) {
        invalidOption(key, `未知选项；可用选项: ${Object.keys(OPTION_SPEC).sort().join(', ')}`);
    }
    switch (kind) {
        case 'string':
            // JSON naturally types page/recPerPage-style values as numbers; accept them as strings.
            if (typeof value === 'number' && Number.isFinite(value)) return String(value);
            if (typeof value !== 'string') invalidOption(key, `必须是字符串，收到 ${typeof value}`);
            return value;
        case 'stringArray':
            if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) {
                invalidOption(key, '必须是字符串数组');
            }
            return value;
        case 'boolean':
            // The string "false" is truthy in JS and would silently bypass guards like --yes.
            if (typeof value !== 'boolean') invalidOption(key, `必须是布尔值，收到 ${typeof value}`);
            return value;
        case 'number':
            if (typeof value !== 'number' || !Number.isFinite(value)) invalidOption(key, `必须是数字，收到 ${typeof value}`);
            return value;
        case 'markdown':
            if (value !== true && typeof value !== 'string') invalidOption(key, '必须是 true 或逗号分隔的字段字符串');
            return value;
    }
}

/**
 * Merge the JSON object supplied through `--options` with parsed CLI options.
 * Explicit CLI values win; Commander's empty array defaults do not. Every JSON
 * key is validated against the known option set and its expected type before
 * merging, so mistyped values (e.g. `"yes": "false"`) cannot slip through as
 * truthy guards and unknown keys fail loudly instead of silently doing nothing.
 */
export function applyOptionsJson(options: ModuleActionOptions): ModuleActionOptions {
    if (options.options === undefined) return options;

    let parsed: unknown;
    try {
        parsed = JSON.parse(options.options);
    } catch {
        throw new ZentaoError('E2009', {
            option: '--options',
            reason: '必须是有效的 JSON 对象',
        });
    }

    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new ZentaoError('E2009', {
            option: '--options',
            reason: '必须是 JSON 对象',
        });
    }

    const merged: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        merged[key] = validateParsedOption(key, value);
    }
    for (const [key, value] of Object.entries(options)) {
        if (key === 'options' || value === undefined) continue;
        if (Array.isArray(value) && value.length === 0) continue;
        merged[key] = value;
    }
    delete merged.options;

    return merged as ModuleActionOptions;
}
