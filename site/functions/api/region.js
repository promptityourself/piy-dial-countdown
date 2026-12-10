/**
 * Tells the page whether to ask before it counts a visit. Visitors in the EEA, the UK and
 * Switzerland are asked first; so is anyone whose country Cloudflare does not know. Same answer
 * shape as promptityourself.com/api/region, so the two sites behave alike.
 */
const ASK = new Set(
	(
		"AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " + // EU
		"IS LI NO GB CH"
	).split(" ")
);

export function onRequestGet({ request }) {
	const country = request.cf?.country ?? "XX";
	const ask = country === "XX" || country === "T1" || ASK.has(country);
	return Response.json({ ask }, { headers: { "cache-control": "no-store" } });
}
