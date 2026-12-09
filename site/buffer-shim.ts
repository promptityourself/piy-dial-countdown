/**
 * `asDataUri` in `src/render.ts` base64-encodes with Node's `Buffer`, which a browser does not have.
 * The plugin keeps it (the hardware is proven on that exact encoding), so the demo supplies the one
 * call it makes: `Buffer.from(text, "utf8").toString("base64")`. Imported first, before any frame.
 */
const globals = globalThis as { Buffer?: unknown };

if (globals.Buffer === undefined) {
	globals.Buffer = {
		from(text: string) {
			const bytes = new TextEncoder().encode(text);
			return {
				toString(): string {
					let binary = "";
					for (const byte of bytes) {
						binary += String.fromCharCode(byte);
					}
					return btoa(binary);
				}
			};
		}
	};
}

export {};
