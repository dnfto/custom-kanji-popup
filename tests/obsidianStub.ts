// Only the packaged runtime uses Obsidian's requestUrl.
export async function requestUrl():Promise<never>{throw new Error('Network unavailable in tests');}
