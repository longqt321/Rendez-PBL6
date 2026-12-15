import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate, Counter } from 'k6/metrics';


const latencyTrend = new Trend('user_req_latency', true);
const errorRate = new Rate('user_error_rate');
const degradedRate = new Rate('user_degraded_rate');

export const options = {
  stages: [

    { duration: '30s', target: 500 },
    { duration: '30s', target: 500 },

    { duration: '30s', target: 1000 },
    { duration: '30s', target: 1000 },

    { duration: '30s', target: 2000 },
    { duration: '30s', target: 2000 },

    { duration: '30s', target: 3000 },
    { duration: '30s', target: 3000 },

    { duration: '30s', target: 5000 },
    { duration: '40s', target: 5000 },

    { duration: '20s', target: 0 },
  ],
  thresholds: {

  },
};

const SEARCH_QUERIES = [
  'cafe', 'banh mi', 'cocktail', 'pizza', 'hai san',
  'tra sua', 'an vat', 'chay', 'steak', 'rooftop',
  'bún chả cá', 'cà phê yên tĩnh', 'quán nhậu bờ kè'
];

const MAP_BBOXES = [
  '16.050,108.200,16.080,108.230',
  '16.030,108.210,16.060,108.240',
  '16.060,108.220,16.090,108.250',
];

const PLACE_IDS = [
  'ge-cafe-66-do-quang-vinh-trung-thanh-khe',
  'bun-dau-mam-tom-36-36-ngo-van-so-hoa-khanh-lien-chieu',
  'com-nha-kieu-thi-68-70-duong-2-thang-9-hai-chau',
  'banh-mi-que-tu-hai-pham-cu-luong-122-pham-cu-luong-son-tra',
  'banh-mi-ong-ty-trung-nu-vuong-189-trung-nu-vuong-hai-chau'
];

export default function () {

  const vuId = __VU;
  const ipSuffix1 = (vuId >> 8) & 255;
  const ipSuffix2 = vuId & 255;
  const clientIp = `113.160.${ipSuffix1}.${ipSuffix2}`;

  const headers = {
    'Accept': 'application/json',
    'X-Forwarded-For': clientIp,
    'User-Agent': `Mozilla/5.0 (Client-VU-${vuId})`,
  };


  const actionType = Math.random();
  let res;

  if (actionType < 0.35) {

    const q = SEARCH_QUERIES[Math.floor(Math.random() * SEARCH_QUERIES.length)];
    res = http.get(`http://127.0.0.1:5173/api/v1/places?q=${encodeURIComponent(q)}&limit=10`, { headers });
  } else if (actionType < 0.60) {

    const endpoint = Math.random() < 0.5 ? '/api/v1/places/suggestions' : '/api/v1/places/daily-picks';
    res = http.get(`http://127.0.0.1:5173${endpoint}`, { headers });
  } else if (actionType < 0.85) {

    const bbox = MAP_BBOXES[Math.floor(Math.random() * MAP_BBOXES.length)];
    res = http.get(`http://127.0.0.1:5173/api/v1/places/map?bbox=${bbox}`, { headers });
  } else {

    const placeId = PLACE_IDS[Math.floor(Math.random() * PLACE_IDS.length)];
    res = http.get(`http://127.0.0.1:5173/api/v1/places/${placeId}`, { headers });
  }

  latencyTrend.add(res.timings.duration);
  degradedRate.add(res.timings.duration > 1000);

  const isSuccess = check(res, {
    'status is 200': (r) => r.status === 200,
  });

  if (!isSuccess) {
    errorRate.add(1);
  } else {
    errorRate.add(0);
  }


  sleep(1.0 + Math.random() * 2.0);
}
