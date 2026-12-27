// 땅의 높이와 무늬를 화면과 다른 스레드에서 셈한다. 점의 순서는 PlaneGeometry와 같다(왼쪽에서 오른쪽, 뒤에서 앞).
import * as G from './ground.js';
onmessage = ({ data: { w, d, nx, nz, dz } }) => {
  const n = (nx + 1) * (nz + 1), y = new Float32Array(n), mask = new Float32Array(n * 4);
  for (let j = 0, i = 0; j <= nz; j++) for (let k = 0; k <= nx; k++, i++) {
    const x = k * w / nx - w / 2, z = j * d / nz - d / 2 + dz; y[i] = G.height(x, z);
    mask[i * 4] = G.pathMask(x, z); mask[i * 4 + 1] = G.brookMask(x, z); mask[i * 4 + 2] = G.mossMask(x, z); mask[i * 4 + 3] = Math.min(1, Math.max(0, 0.35 + G.clearance(x, z) * 0.9));
  }
  postMessage({ y, mask }, [y.buffer, mask.buffer]);
};
