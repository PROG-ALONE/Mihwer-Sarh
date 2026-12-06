(() => {
  "use strict";
  const status = document.getElementById("sarhLinkStatus");
  const button = document.getElementById("approveSarhLink");
  let centralOrigin = null;
  let pending = null;
  fetch("/api/v1/auth-config", { cache: "no-store" }).then(async response => {
    if (!response.ok) throw new Error("تعذر تحميل إعداد الربط.");
    const config = await response.json();
    if (typeof config.sarhAccountOrigin !== "string" || !config.sarhAccountOrigin) {
      throw new Error("ربط حساب صَرح غير مهيّأ.");
    }
    const url = new URL(config.sarhAccountOrigin);
    if ((url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) ||
        url.origin !== config.sarhAccountOrigin || !window.opener) throw new Error("افتح صفحة الربط من حساب صَرح الموثوق.");
    centralOrigin = url.origin;
    status.textContent = "بانتظار طلب صَرح الموثوق. سجّل الدخول إلى مِحوَر ثم وافق على الربط.";
  }).catch(error => { status.textContent = error.message || "ربط صَرح غير مهيّأ."; });
  window.addEventListener("message", event => {
    if (!centralOrigin || event.origin !== centralOrigin || event.source !== window.opener ||
        event.data?.type !== "sarh:link-request" || typeof event.data.nonce !== "string" ||
        !/^[0-9a-f]{64}$/i.test(event.data.nonce)) return;
    pending = event.data.nonce;
    button.disabled = false;
  });
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      if (!pending || !window.opener || !centralOrigin) throw new Error("انتهى طلب الربط؛ افتحه مجدداً من صَرح.");
      const token = await window.MihwarSession?.getAccessToken();
      if (!token) throw new Error("سجّل الدخول إلى مِحوَر أولاً.");
      window.opener.postMessage({ type: "mihwar:link-proof", nonce: pending, productToken: token }, centralOrigin);
      pending = null;
      status.textContent = "أُرسل إثبات الجلسة مباشرة إلى نافذة صَرح الموثوقة؛ تحقق من نتيجة الربط هناك.";
    } catch (error) {
      status.textContent = error.message || "تعذر الربط.";
      button.disabled = !pending;
    }
  });
})();
