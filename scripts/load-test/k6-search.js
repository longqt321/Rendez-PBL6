import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  insecureSkipTLSVerify: true,
  stages: [
    { duration: "10s", target: 20 },
    { duration: "10s", target: 50 },
    { duration: "10s", target: 100 },
    { duration: "10s", target: 200 },
    { duration: "8s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.05"],
  },
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "p(99)", "max"],
};

const BASE = __ENV.BASE_URL || "https://localhost:5173";
const queries = ["ca phe san vuon", "hai san", "an vat dem", "cafe lam viec", "mi quang"];
const detailId = "hai-san-cua-bien-112-vo-nguyen-giap-son-tra";

export default function () {
  const r = Math.random();
  const ip = `10.${(__VU % 200) + 1}.${(__ITER % 200) + 1}.1`;
  const params = { headers: { "X-Forwarded-For": ip } };
  let res;
  if (r < 0.45) {
    const q = queries[Math.floor(Math.random() * queries.length)];
    res = http.get(`${BASE}/api/v1/places?q=${encodeURIComponent(q)}&limit=20`, params);
  } else if (r < 0.7) {
    res = http.get(`${BASE}/api/v1/places?limit=20`, params);
  } else if (r < 0.9) {
    res = http.get(`${BASE}/api/v1/places/${detailId}`, params);
  } else {
    res = http.get(`${BASE}/healthz`, params);
  }
  check(res, { "status 200": (x) => x.status === 200 });
  sleep(0.2);
}