import { AsyncLocalStorage } from 'node:async_hooks';
import { realpathSync } from 'node:fs';
import { sep } from 'node:path';
import { extendModuleAction } from 'zentao-api';
import { ZentaoError } from '../errors.js';

export const LOCAL_FILE_UPLOAD_UNAVAILABLE = 'HTTP MCP 不支持通过本地路径上传服务端文件，请使用本地 CLI 或 stdio MCP';
/** Store shape: `true` = all local uploads blocked; `{ root }` = uploads must stay inside root. */
type UploadPolicy = true | { root: string };
const remoteRequest = new AsyncLocalStorage<UploadPolicy>();
let guardInstalled = false;

export function localUploadsBlocked(): boolean {
    return remoteRequest.getStore() === true;
}

/** Configured upload root for the current remote request, when allowlist mode is active. */
export function localUploadRootPolicy(): string | undefined {
    const store = remoteRequest.getStore();
    return store && store !== true ? store.root : undefined;
}

/** Restrict a resolved local upload path to the configured root after resolving symlinks. */
export function ensureUploadPathWithinRoot(filePath: string, root: string): void {
    let resolved: string;
    let resolvedRoot: string;
    try {
        resolved = realpathSync(filePath);
        resolvedRoot = realpathSync(root);
    } catch {
        throw new ZentaoError('E2009', { option: 'file', reason: '文件或根目录不存在' });
    }
    if (resolved !== resolvedRoot && !resolved.startsWith(resolvedRoot.endsWith(sep) ? resolvedRoot : resolvedRoot + sep)) {
        throw new ZentaoError('E2009', { option: 'file', reason: '上传路径超出允许的根目录 ZENTAO_MCP_UPLOAD_ROOT' });
    }
}

/**
 * Run `run` under the remote upload policy. Without a root every local upload is
 * blocked; with one, every local path the request touches (multipart param or
 * rich-text `file://` image) must resolve inside the root.
 */
export function withoutLocalUploads<T>(run: () => T, root?: string): T {
    if (!guardInstalled) {
        // SDK rich-text uploads also enter file/create, before the SDK opens the file.
        extendModuleAction('file', 'create', action => {
            const original = action.beforeRequest;
            return { ...action, beforeRequest: async request => {
                if (localUploadsBlocked()) throw new ZentaoError('E2009', { option: 'file/create', reason: LOCAL_FILE_UPLOAD_UNAVAILABLE });
                return original ? original(request) : {};
            } };
        });
        guardInstalled = true;
    }
    return remoteRequest.run(root ? { root } : true, run);
}
