/* Background chunk generation & light worker (offloads CPU from UI thread) */
importScripts('/world.js?v=20261207v10');

const { VoxelWorld } = self.NarraWorld;
let world = null;

self.onmessage = (ev) => {
  const msg = ev.data;
  if (!msg) return;

  if (msg.type === 'init') {
    world = new VoxelWorld(msg.seed || 0, msg.edits || {}, msg.netherEdits || {}, msg.dimension || 'overworld', {
      worldType: msg.worldType || 'default',
      endEdits: msg.endEdits || {},
      metaEdits: msg.metaEdits || {},
      netherMetaEdits: msg.netherMetaEdits || {},
      endMetaEdits: msg.endMetaEdits || {}
    });
    return;
  }
  if (!world) return;

  if (msg.type === 'dimension') {
    world.setDimension(msg.dimension);
    return;
  }

  if (msg.type === 'edit') {
    world.setBlock(msg.wx, msg.wy, msg.wz, msg.blockId, true);
    return;
  }

  if (msg.type === 'meta') {
    world.setMeta(msg.wx, msg.wy, msg.wz, msg.val, true);
    return;
  }

  if (msg.type === 'gen') {
    if (msg.dim && msg.dim !== world.dimension) {
      world.setDimension(msg.dim);
    }
    const ch = world.generateChunk(msg.cx, msg.cz);
    const dataCopy = new Uint8Array(ch.data);
    const lightCopy = new Uint8Array(ch.light);
    const metaCopy = new Uint8Array(ch.meta);
    // Keep worker memory tiny on low-RAM devices
    if (world.chunks.size > 128) {
      const oldestKey = world.chunks.keys().next().value;
      if (oldestKey) world.chunks.delete(oldestKey);
    }
    self.postMessage(
      {
        type: 'chunk',
        cx: msg.cx,
        cz: msg.cz,
        dim: world.dimension,
        maxY: ch.maxY,
        data: dataCopy,
        light: lightCopy,
        meta: metaCopy
      },
      [dataCopy.buffer, lightCopy.buffer, metaCopy.buffer]
    );
  }
};
