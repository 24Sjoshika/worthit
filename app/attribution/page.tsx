import fs from "node:fs";
import path from "node:path";

interface ManifestItem {
  id: string;
  localPath: string;
  label: string;
  category: string;
  artist: string;
  license: string;
  licenseUrl?: string;
  sourceUrl: string;
  sourceName: string;
}

export default function AttributionPage() {
  const manifestPath = path.join(process.cwd(), "lib", "image-manifest.json");
  let items: ManifestItem[] = [];
  if (fs.existsSync(manifestPath)) {
    try {
      items = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    } catch {
      items = [];
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      <div className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <h1 className="font-display text-3xl font-extrabold text-[#14213D]">
            Photographic Asset Attribution
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-[#64748B]">
            All photographs bundled under <code>public/images/</code> are openly licensed assets
            downloaded locally from Wikimedia Commons and Openverse. Listings in this demo use
            representative photography and do not represent official photographs of specific real
            restaurants, hotels, or merchant properties.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <p className="mb-2 text-xs text-[#64748B] sm:hidden">
          Swipe table right to inspect creator, license, and source →
        </p>
        <div className="overflow-x-auto rounded-xl border border-[#E5E7EB] bg-white">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#F6F7F9] font-semibold uppercase tracking-wider text-[#64748B]">
              <tr>
                <th className="px-4 py-3">Asset</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Creator</th>
                <th className="px-4 py-3">License</th>
                <th className="px-4 py-3">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-[#475569]">
                    {item.localPath}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-[#111827]">{item.label}</td>
                  <td className="px-4 py-2.5 text-[#475569]">{item.artist}</td>
                  <td className="px-4 py-2.5">
                    {item.licenseUrl ? (
                      <a
                        href={item.licenseUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#2563EB] hover:underline"
                      >
                        {item.license}
                      </a>
                    ) : (
                      item.license
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#2563EB] hover:underline"
                    >
                      {item.sourceName}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
