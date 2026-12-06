import "./styles/tokens.css";
import "./styles/base.css";

export function mountPhaseBScaffold(documentRoot: Document = document): void {
  if (documentRoot.body.dataset.mihwarPhaseB === "booted") return;
  documentRoot.body.dataset.mihwarPhaseB = "booted";
  const banner = documentRoot.createElement("aside");
  banner.className = "mihwar-ui mihwar-phase-b-scaffold";
  banner.setAttribute("role", "status");
  banner.setAttribute("dir", "rtl");
  banner.textContent = "Phase B scaffold — الواجهة الحالية لم تُستبدل بعد";
  documentRoot.body.append(banner);
}
