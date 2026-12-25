// 萬用插座・伺服器門的瀏覽器那一半：把伺服器發的票交給手機的指紋或臉去簽。用法看 door/README.md
{
  const 字 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const 解 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  window.插座門 = window.socketDoor = {
    async 簽(票) {
      const a = await navigator.credentials.get({ publicKey: { challenge: 解(票.題), rpId: 票.站, allowCredentials: 票.鑰們.map((id) => ({ type: "public-key", id: 解(id) })), userVerification: "required", timeout: 60000 } });
      return { 號: 票.號, 鑰: 字(a.rawId), 說: 字(a.response.clientDataJSON), 證: 字(a.response.authenticatorData), 簽: 字(a.response.signature) };
    },
    async 登記(票, 名) {
      const c = await navigator.credentials.create({ publicKey: { challenge: 解(票.題), rp: { id: 票.站, name: 票.站 }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 名, displayName: 名 },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], authenticatorSelection: { userVerification: "required" }, timeout: 60000 } });
      return { 號: 票.號, id: 字(c.rawId), 公鑰: 字(c.response.getPublicKey()), 說: 字(c.response.clientDataJSON) };
    },
  };
}
