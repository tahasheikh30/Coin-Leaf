import { announceSpending } from "@/lib/spending";
import { cleanApiUrl } from "@/lib/apiUrl";
import { clearDeviceTraces } from "@/lib/traces";
import { createClient } from "@/lib/supabase/client";

export const API_URL = cleanApiUrl(process.env.NEXT_PUBLIC_API_URL);

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";
type Options = {
  method?: Method;
  body?: unknown;
  quiet?: boolean; // for background checks that change nothing the pages show
  space?: string; // instead of the space that is selected
};
type Call = { method?: Method; body?: BodyInit; contentType?: string; space?: string; timeoutMs?: number };

const SLOW_DOWN = "Too many requests. Please wait a moment and try again.";

// Sections that only exist for a person (stocks, net worth, tax and so on) always use the personal space, whatever is selected.
const PERSONAL_PATHS = ["/holdings", "/assets", "/net-worth", "/savings-transfers", "/dividends", "/alerts", "/freelancer", "/profile", "/account", "/households", "/features"];

// All data goes through the backend API. The browser only holds the login session (Supabase Auth) and sends its
// access token with every request.
class ApiClient {
  // Answers from recent GET requests, kept in memory only (never saved to disk, gone on reload). Pages show them
  // straight away while a fresh copy loads, so moving between pages feels instant. Any change or sign out clears
  // everything. Answers are kept per space, so switching never shows the wrong numbers.
  private readonly cache = new Map<string, unknown>();
  private readonly inflight = new Map<string, Promise<unknown>>();
  // Goes up whenever the cache is cleared. An answer that was asked for before that is too old to keep.
  private generation = 0;
  private user: string | null = null;
  private space = "personal";
  private waiting = 0;

  // How many requests the page is waiting on right now. The footer stays hidden until a page has its data.
  readonly requestsWaiting = () => this.waiting;

  readonly setSpace = (space: string) => {
    if (space === this.space) return;
    this.space = space;
    this.clearCache();
  };

  readonly clearCache = () => {
    this.generation++;
    this.cache.clear();
    this.inflight.clear();
  };

  readonly peek = <T>(path: string): T | undefined => this.cache.get(this.keyOf(path)) as T | undefined;

  readonly api = async <T = unknown>(path: string, options: Options = {}): Promise<T> => {
    const { method = "GET", quiet } = options;
    if (method === "GET") return this.read<T>(path, options);
    const result = await this.counted(this.json<T>(path, options), quiet);
    if (!quiet) this.clearCache();
    if (path.startsWith("/transactions")) announceSpending();
    return result;
  };

  // Sends a photo as the raw request body and reads the JSON answer (for example a scanned receipt).
  readonly postPhoto = async <T>(path: string, file: Blob): Promise<T> => {
    const res = await this.sendPhoto(path, file);
    await this.check(res, "Could not read that photo");
    return (await res.json()) as T;
  };

  readonly uploadFile = async (path: string, file: Blob): Promise<void> => {
    const res = await this.sendPhoto(path, file);
    this.clearCache();
    await this.check(res, "Upload failed");
  };

  // Reads a photo from the API. The result can be shown with URL.createObjectURL.
  readonly fetchBlob = async (path: string): Promise<Blob> => {
    const res = await this.send(path, { timeoutMs: 30_000 });
    await this.check(res, "Could not load the photo");
    return res.blob();
  };

  // Downloads a file from the API (CSV, JSON or PDF).
  readonly downloadFile = async (path: string, filename: string) => {
    const res = await this.send(path, { timeoutMs: 60_000 });
    await this.check(res, "Export failed", "Too many exports. Please wait a minute and try again.");
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  private spaceFor(path: string) {
    const base = path.split("?")[0];
    return PERSONAL_PATHS.some((p) => base === p || base.startsWith(p + "/")) ? "personal" : this.space;
  }

  private keyOf(path: string, space = this.spaceFor(path)) {
    return `${space}|${path}`;
  }

  // Two parts of a page asking for the same thing share one request.
  private read<T>(path: string, options: Options): Promise<T> {
    const key = this.keyOf(path, options.space);
    const pending = this.inflight.get(key);
    if (pending) return pending as Promise<T>;
    const started: Promise<T> = this.counted(this.json<T>(path, options, key), options.quiet).finally(() => {
      if (this.inflight.get(key) === started) this.inflight.delete(key);
    });
    this.inflight.set(key, started);
    return started;
  }

  private async counted<T>(request: Promise<T>, quiet?: boolean): Promise<T> {
    if (quiet) return request;
    this.waiting++;
    try {
      return await request;
    } finally {
      this.waiting--;
    }
  }

  // Asks for JSON, and keeps the answer when a cache key is given.
  private async json<T>(path: string, { method, body, space }: Options, key?: string): Promise<T> {
    const session = await this.session();
    const userId = session?.user.id ?? null;
    if (userId !== this.user) {
      // Keep what this very request is registered under: it belongs to the new person.
      const mine = key ? this.inflight.get(key) : undefined;
      this.clearCache();
      if (key && mine) this.inflight.set(key, mine);
      this.user = userId;
    }
    const generation = this.generation;
    const res = await this.send(path, { method, space, ...(body !== undefined ? { body: JSON.stringify(body), contentType: "application/json" } : {}) }, session);
    if (res.status === 401) await this.signedOut(res);
    if (res.status === 204) return undefined as T;
    await this.check(res, "Request failed");
    const answer = (await res.json().catch(() => ({}))) as T;
    if (key && generation === this.generation) this.cache.set(key, answer);
    return answer;
  }

  private sendPhoto(path: string, file: Blob) {
    return this.send(path, { method: "POST", body: file, contentType: file.type, timeoutMs: 60_000 });
  }

  private async session() {
    return (await createClient().auth.getSession()).data.session;
  }

  private async send(path: string, { method = "GET", body, contentType, space = this.spaceFor(path), timeoutMs = 20_000 }: Call, known?: Awaited<ReturnType<ApiClient["session"]>>): Promise<Response> {
    const session = known === undefined ? await this.session() : known;
    try {
      return await fetch(`${API_URL}/api${path}`, {
        method,
        headers: {
          ...(contentType ? { "Content-Type": contentType } : {}),
          ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
          ...(space !== "personal" ? { "X-Space": space } : {}),
        },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      // The server may have gone to sleep: make the next page load check it again.
      try {
        sessionStorage.removeItem("cl-server-awake");
      } catch {}
      throw new ApiError("Cannot reach the server. Please try again.", 0);
    }
  }

  private async check(res: Response, fallback: string, tooMany = SLOW_DOWN) {
    if (res.ok) return;
    if (res.status === 429) throw new ApiError(tooMany, 429);
    const answer = await res.json().catch(() => null);
    throw new ApiError(answer?.error ?? fallback, res.status);
  }

  // The session is not accepted any more: go and sign in again.
  private async signedOut(res: Response): Promise<never> {
    this.clearCache();
    const answer = await res.json().catch(() => null);
    // Signed in with a password but the authenticator code is still owed: ask for it, do not sign out.
    if (answer?.code === "mfa_required") {
      window.location.href = "/verify";
      throw new ApiError("Two-step verification required", 401);
    }
    clearDeviceTraces();
    await createClient().auth.signOut();
    window.location.href = "/login";
    throw new ApiError("Session expired", 401);
  }
}

const client = new ApiClient();
export const { api, peek, postPhoto, uploadFile, fetchBlob, downloadFile, requestsWaiting, setSpace: setApiSpace, clearCache: clearApiCache } = client;
