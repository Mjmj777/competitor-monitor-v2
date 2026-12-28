// Keep installed single-offer shortcuts working after moving the form.
if (location.hash === "#mobile-capture" || location.hash.startsWith("#mobile-capture=")) {
  location.replace("mobile.html" + location.hash);
}
