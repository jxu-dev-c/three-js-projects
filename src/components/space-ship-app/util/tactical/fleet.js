import { berths, createFleet, dock } from "../../../../../space_object_assets/web/fleet.mjs";

// Resolve glTF's relative buffer and atlas URLs through the same hashed webpack
// manifest in development and production. Only requested files are downloaded.
const files = require.context("../../../../../space_object_assets/web", true, /\.(gltf|bin|jpg|png)$/);
const fleet = createFleet("fleet", (url) => files(url.replace(/^fleet\//, "./")));

export async function loadAssembly(id, low) {
  const companion = id === "STN-03" || id === "LNA-02" ? id + "A" : null;
  const [main, part] = await Promise.all([
    fleet.load(id, low),
    companion && fleet.load(companion, low),
  ]);
  if (part && id === "LNA-02") {
    const occupied = 1;
    main.add(dock(part, occupied));
    if (!low) main.userData.openBerths = berths.filter((_, index) => index !== occupied);
  } else if (part) main.add(part);
  return main;
}
