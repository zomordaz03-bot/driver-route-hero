// Android App Links: proves com.aho.driver owns this domain. Add Play App Signing SHA-256 here too.
import { createFileRoute } from "@tanstack/react-router";

const FINGERPRINTS = [
  "36:44:53:BA:FC:ED:DF:2E:91:BE:F4:D6:B8:39:E7:1F:77:2A:12:3D:32:66:80:A8:62:8E:64:63:79:0F:9F:E1",
];

export const Route = createFileRoute("/.well-known/assetlinks.json")({
  server: {
    handlers: {
      GET: () =>
        Response.json(
          [
            {
              relation: ["delegate_permission/common.handle_all_urls"],
              target: { namespace: "android_app", package_name: "com.aho.driver", sha256_cert_fingerprints: FINGERPRINTS },
            },
          ],
          { headers: { "cache-control": "public, max-age=3600" } },
        ),
    },
  },
});
