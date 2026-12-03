import { access } from "node:fs/promises";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TS_EXTENSIONS = [".ts", ".tsx"];

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    if (!specifier.startsWith(".") && !specifier.startsWith("/")) throw error;

    const parentPath = context.parentURL ? dirname(fileURLToPath(context.parentURL)) : process.cwd();
    const candidateBase = resolvePath(parentPath, specifier);
    if (/\.(?:ts|tsx|js|mjs|cjs|json)$/.test(candidateBase)) throw error;

    for (const extension of TS_EXTENSIONS) {
      const candidate = `${candidateBase}${extension}`;
      try {
        await access(candidate);
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      } catch {
        // Try the next TypeScript extension.
      }
    }
    throw error;
  }
}
