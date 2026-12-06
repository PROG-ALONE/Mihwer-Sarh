import { readBootFlag } from "./config";

if (readBootFlag()) {
  void import("./bootstrap").then(({ mountPhaseBScaffold }) => mountPhaseBScaffold());
  const galleryFlag = new URLSearchParams(globalThis.location?.search ?? "").get("mihwar_gallery");
  if (import.meta.env.DEV && galleryFlag === "1") {
    void import("./dev/gallery").then(({ mountGallery }) => mountGallery());
  }
}
