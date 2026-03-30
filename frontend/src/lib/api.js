const BASE = import.meta.env.VITE_API_URL || "/api";

async function fetchJSON(path) {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

export const api = {
  getClusters: () => fetchJSON("/clusters"),
  getCluster: (id) => fetchJSON(`/clusters/${id}`),
  getNewspapers: () => fetchJSON("/newspapers"),
  getBiasMap: () => fetchJSON("/bias-map"),
  getPartyMediaMatrix: () => fetchJSON("/party-media-matrix"),
  getHealth: () => fetchJSON("/health"),
};
