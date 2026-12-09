/**
 * One address for every page: www.dialitcountdown.com answers with a permanent redirect to the bare
 * domain, so search engines count one site, not two. Done here because the zone token cannot write
 * redirect rules. Everything else passes through untouched.
 */
export async function onRequest({ request, next }) {
	const url = new URL(request.url);
	if (url.hostname === "www.dialitcountdown.com") {
		url.hostname = "dialitcountdown.com";
		return Response.redirect(url.toString(), 301);
	}
	return next();
}
