/* Minimal vanilla ZIP writer (store method, no compression).
   QR PNGs are already compressed, so storing is fine.
   Loadable in Node for tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ZipStore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var CRC_TABLE = null;
  function crc32(bytes) {
    if (!CRC_TABLE) {
      CRC_TABLE = [];
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        CRC_TABLE[n] = c >>> 0;
      }
    }
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++)
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }
  function utf8(str) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str);
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return new Uint8Array(out);
  }
  /* files: [{name: string, data: Uint8Array}] -> Uint8Array zip */
  function createZip(files) {
    var chunks = [], central = [], offset = 0;
    function u16(v) { return new Uint8Array([v & 0xff, (v >> 8) & 0xff]); }
    function u32(v) {
      return new Uint8Array([v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >>> 24) & 0xff]);
    }
    function push(arr, bytes) { arr.push(bytes); return bytes.length; }
    files.forEach(function (file) {
      var nameBytes = utf8(file.name);
      var crc = crc32(file.data);
      var size = file.data.length;
      var local = [];
      push(local, u32(0x04034b50)); push(local, u16(20)); push(local, u16(0x0800));
      push(local, u16(0)); push(local, u16(0)); push(local, u16(0x21));
      push(local, u32(crc)); push(local, u32(size)); push(local, u32(size));
      push(local, u16(nameBytes.length)); push(local, u16(0));
      push(local, nameBytes);
      var localLen = local.reduce(function (a, b) { return a + b.length; }, 0);
      local.forEach(function (c) { chunks.push(c); });
      chunks.push(file.data);

      var cen = [];
      push(cen, u32(0x02014b50)); push(cen, u16(20)); push(cen, u16(20));
      push(cen, u16(0x0800)); push(cen, u16(0)); push(cen, u16(0)); push(cen, u16(0x21));
      push(cen, u32(crc)); push(cen, u32(size)); push(cen, u32(size));
      push(cen, u16(nameBytes.length)); push(cen, u16(0)); push(cen, u16(0));
      push(cen, u16(0)); push(cen, u16(0)); push(cen, u32(0)); push(cen, u32(offset));
      push(cen, nameBytes);
      cen.forEach(function (c) { central.push(c); });
      offset += localLen + size;
    });
    var centralSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var end = [];
    push(end, u32(0x06054b50)); push(end, u16(0)); push(end, u16(0));
    push(end, u16(files.length)); push(end, u16(files.length));
    push(end, u32(centralSize)); push(end, u32(offset)); push(end, u16(0));
    var all = chunks.concat(central, end);
    var total = all.reduce(function (a, b) { return a + b.length; }, 0);
    var out = new Uint8Array(total), pos = 0;
    all.forEach(function (c) { out.set(c, pos); pos += c.length; });
    return out;
  }
  return { createZip: createZip, crc32: crc32 };
});
