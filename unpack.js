import init, { unpack } from './pkg/orchard.js?v=029976a';
let up = null;
onmessage = async ({ data }) => {
  if (data.module) {
    up = init({ module_or_path: data.module });
    await up.then(() => postMessage({ up: true }), () => postMessage({ failed: true }));
    return;
  }
  try {
    await up;
    const run = unpack(data.file, data.sizes);
    postMessage({ name: data.name, run }, [run.buffer]);
  } catch {
    postMessage({ failed: true });
  }
};
