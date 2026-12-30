// Add to any page: <script src="https://YOUR-HOST/widget.js" defer></script>
(() => {
  const origin = new URL(document.currentScript.src).origin;

  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-expanded", "false");
  button.style.cssText =
    "position:fixed;right:16px;bottom:16px;z-index:2147483647;min-height:48px;padding:0 22px;border:0;border-radius:999px;background:#0f4c4a;color:#fbf7f0;font:600 16px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer";

  let frame;
  const show = (open) => {
    button.textContent = open ? "Close chat" : "Ask a question";
    button.setAttribute("aria-expanded", String(open));
    if (open && !frame) {
      frame = document.createElement("iframe");
      frame.src = origin + "/widget";
      frame.title = "Chat with the business";
      // Full width on phones, a panel above the button on larger screens.
      frame.style.cssText =
        "position:fixed;right:max(0px,min(16px,calc(100vw - 400px)));bottom:80px;z-index:2147483647;width:min(400px,100vw);height:min(620px,calc(100dvh - 88px));border:1px solid rgba(0,0,0,.15);border-radius:16px;background:#fbf7f0;box-shadow:0 16px 48px rgba(0,0,0,.25)";
      document.body.append(frame);
    }
    if (frame) frame.style.display = open ? "block" : "none";
  };

  button.addEventListener("click", () => show(button.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("keydown", (e) => e.key === "Escape" && button.getAttribute("aria-expanded") === "true" && show(false));
  window.addEventListener("message", (e) => {
    if (e.origin !== origin || e.source !== frame?.contentWindow || e.data !== "front-desk:close") return;
    show(false);
    button.focus();
  });
  show(false);
  document.body.append(button);
})();
