// 태블릿 질문 앱 접근 확인(링크를 아는 사람만). 연사별 키는 관리자 링크(#마스터키)에서만 계산되며, 여기엔 확인용 해시만 둠.
window.AAC_TAB = (() => {
  const H = {
  "park": "79cac842819a01980a4e3a5ff3ddd8a4f3d95b57fcd358ffb1a60b89271438a4",
  "lee-sh": "d14a824a5f9acedaec69d470c8a06782e7cb51b2221b64a380ccdb4796c74de6",
  "lee-mt": "6a8c2ab2849b53081e1012357553495b3b7584018e1c9bc662327fa26c1dfdaf",
  "yoo": "05af6c4f7ec0ca1816556f2ea78c972b740a3278b4e48164c610c6b814b6e5bd",
  "lee-ch": "d5d6be575e8666dd3e66108205487c9b06c7168978cf38c082f5e596378dfb4b",
  "choi": "026414d8d5decd61213212e2c05eb444b63b0258d1574485b4315cdec97f9099",
  "iitp": "4b1fcd875aeea45ed9072befad2e4a8f2d53c77b0eeb524c0080dd42fa605f12",
  "nipa": "70f46a6e71d75c0d861cd1b6c2ae0ce05e1eaeac58a3a3ab27afe0c024b33737",
  "nia": "1418c9113ee6f1260212f031aec412e336912c78b4233469988836f2c6c730f6",
  "podium-all": "4851fc9e44cc2cb0bbd2f556d23cb39fce28b2980431bdee2f5b7153ada8b120",
  "podium": "ab6ad3676b091d8b2799a724208f6910f9b2aea62a5707d5efab31ce89474085",
  "tta": "f6d7d805555bcaad8b4fbbeab3c6610eeb7fc8e7d88035b0aca1fc7376040279"
};
  const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
  return {
    ids: Object.keys(H),
    key: async (master, pid) => (await sha("aac-tab:" + master + ":" + pid)).slice(0, 12),
    ok: async (pid, k) => !!(H[pid] && k && (await sha("aac-tab-chk:" + pid + ":" + k)) === H[pid])
  };
})();
