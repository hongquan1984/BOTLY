import { register } from "node:module";
import { pathToFileURL } from "node:url";

register("./resolve-ts.mjs", pathToFileURL(`${process.cwd()}/tests/domain/`));
