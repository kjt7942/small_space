// STILL=1이면 파일이 바뀌어도 페이지를 다시 열지 않는다(촬영과 측정용, 포트 5212)
const still = process.env.STILL;
export default { cacheDir: still ? 'node_modules/.vite-still' : 'node_modules/.vite', server: still ? { hmr: false, port: 5212 } : {}, build: { target: 'esnext', chunkSizeWarningLimit: 3000 } };
