// 모든 셰이더가 함께 읽는 값. main.js가 매 프레임 채우고, 다른 파일은 읽기만 한다.
import * as THREE from 'three';
export const U = {
  uTime: { value: 0 },
  uWind: { value: 0.35 },                              // 0..1 바람 세기
  uWet: { value: 0.25 },                               // 0..1 젖음(비가 오면 1)
  uSnow: { value: 0 },                                 // 0..1 서리와 눈
  uAnt: { value: new THREE.Vector4(0, 0, 0, 0.55) },   // xyz 개미, w 풀을 밀어내는 반지름
  uTouch: { value: new THREE.Vector4(0, 0, 0, 0) },    // xyz 손끝이 스친 자리, w 세기 0..1
  uSunDir: { value: new THREE.Vector3(-0.5, 0.6, -0.6).normalize() }, // 땅에서 해 쪽으로
  uSunColor: { value: new THREE.Color(1, 0.9, 0.7) },  // 세기를 곱한 값
};
const q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
export const params = q;
export const LOW = q.get('q') === 'low' || (typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches);
