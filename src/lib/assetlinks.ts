// Android App Links: proves com.aho.driver owns this domain. Add the Play App Signing SHA-256 to FINGERPRINTS too.
export const ASSETLINKS_PATH = "/.well-known/assetlinks.json";

const FINGERPRINTS = [
  "36:44:53:BA:FC:ED:DF:2E:91:BE:F4:D6:B8:39:E7:1F:77:2A:12:3D:32:66:80:A8:62:8E:64:63:79:0F:9F:E1",
  "73:6A:4D:34:71:C8:8E:67:B3:5B:0A:A0:D8:9E:25:EF:14:D8:72:D6:2B:DA:5B:AD:42:C0:B4:10:3E:0A:0C:18",
  "3F:CC:57:80:D3:AE:FE:72:0E:12:8E:2F:FB:95:F2:2F:4D:D4:AC:BA:21:7D:BD:FE:28:27:DF:4D:49:42:23:9F",
  "F8:18:D2:CC:CC:2C:1A:7A:F3:4B:CB:F5:35:31:C7:C9:D0:D4:D3:3A:A9:D0:11:A8:A4:12:BE:B1:06:60:E5:00",
];

export function assetlinksResponse(): Response {
  return Response.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: { namespace: "android_app", package_name: "com.aho.driver", sha256_cert_fingerprints: FINGERPRINTS },
      },
    ],
    { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } },
  );
}
