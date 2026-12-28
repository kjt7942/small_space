# 내 PC에서 돌리는 설정. 실제 Cloudflare와 같은 실행기(workerd)로 같은 worker.js를 켠다: npm run crowd
using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [(name = "crowd", worker = (
    modules = [(name = "worker.js", esModule = embed "worker.js")],
    compatibilityDate = "2026-10-01",
    durableObjectNamespaces = [(className = "Garden", uniqueKey = "garden", enableSql = true)],
    durableObjectStorage = (inMemory = void),
    bindings = [(name = "GARDEN", durableObjectNamespace = "Garden")]
  ))],
  sockets = [(name = "http", address = "127.0.0.1:8787", http = (), service = "crowd")]
);
