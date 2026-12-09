import nodeResolve from "@rollup/plugin-node-resolve";
import terser from "@rollup/plugin-terser";
import typescript from "@rollup/plugin-typescript";

/**
 * Bundles the site's try-it demo for the browser. It imports the plugin's own pure modules from
 * `src/`, so the demo draws exactly the frames the plugin draws.
 *
 * @type {import('rollup').RollupOptions}
 */
export default {
	input: "site/demo.ts",
	output: { file: "site/.build/demo.js", format: "es" },
	plugins: [typescript({ tsconfig: "site/tsconfig.json" }), nodeResolve({ browser: true }), terser()]
};
