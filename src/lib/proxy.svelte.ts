import { SvelteMap } from "svelte/reactivity";

interface SteamUGCFile {
    data: {
        filename: string;
        url: string;
        size: number;
    }
}

interface Loading { status: "loading" };
interface RequestFailed { status: "requestFailed" };
interface ProxyFailed { status: "proxyFailed" };
interface Success {
    status: "success";
    url: string;
}
type DecalResult = Loading | RequestFailed | ProxyFailed | Success;

export const decalUrls = new SvelteMap<string, DecalResult>();
const baseUrl = "http://localhost:7523/relay/resolve-ugc";

export async function purgeFailed() {
    for(const [id, result] of decalUrls) {
        if(result.status === "requestFailed" || result.status === "proxyFailed") {
            decalUrls.delete(id);
        }
    }
}

export async function fetchDecal(id: string) {
    if(decalUrls.has(id)) return;

    const url = `${baseUrl}?id=${id}`;
    decalUrls.set(id, { status: "loading" });

    try {
        const res = await fetch(url);
        if(!res.ok) throw new Error("Response not ok");

        const json = await res.json() as SteamUGCFile;
        if(!json?.data?.url) {
            decalUrls.set(id, { status: "proxyFailed" });
            return;
        }

        decalUrls.set(id, { status: "success", url: json.data.url });
    } catch(e) {
        decalUrls.set(id, { status: "requestFailed" });
    }
}