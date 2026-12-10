// Google Analytics, only with consent where the law asks for it. /api/region says whether to ask.
// No tracking for automated browsers (our own tests) or after a visit to any page with ?me=1.
const ID = "G-W64D6YXV4M";
const KEY = "consent";

function remember(key, value) {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		// private mode: the choice lasts for this page only
	}
}

function recall(key) {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function count() {
	if (window.gtag) return;
	window.dataLayer = window.dataLayer || [];
	window.gtag = function gtag() {
		window.dataLayer.push(arguments);
	};
	window.gtag("consent", "default", {
		analytics_storage: "granted",
		ad_storage: "denied",
		ad_user_data: "denied",
		ad_personalization: "denied"
	});
	window.gtag("js", new Date());
	window.gtag("config", ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
	const script = document.createElement("script");
	script.async = true;
	script.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
	document.head.append(script);
}

const params = new URLSearchParams(location.search);
if (params.has("me")) remember("me", params.get("me") === "1" ? "1" : null);

for (const reset of document.querySelectorAll("[data-consent-reset]")) {
	reset.addEventListener("click", () => {
		remember(KEY, null);
		location.reload();
	});
}

const banner = document.getElementById("consent");
const choice = recall(KEY);

if (!navigator.webdriver && recall("me") !== "1" && banner) {
	for (const button of banner.querySelectorAll("button")) {
		button.addEventListener("click", () => {
			remember(KEY, button.dataset.analytics);
			banner.hidden = true;
			if (button.dataset.analytics === "granted") count();
		});
	}
	if (choice === "granted") count();
	else if (choice !== "denied") {
		fetch("/api/region")
			.then((response) => (response.ok ? response.json() : null))
			.then((region) => {
				if (region === null) return;
				if (region.ask) banner.hidden = false;
				else count();
			})
			.catch(() => {});
	}
}
