import { register } from "node:module";
register("./test-typescript-loader.mjs", import.meta.url);
await import("../tests/retail-comparisons.test.mjs");

