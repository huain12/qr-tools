/* QR Tools Hub editor: live preview, styling, PNG/SVG export,
   logo overlay, scan test (lazy jsQR), bulk ZIP generation. */
(function () {
  "use strict";
  var cfg = window.QR_TOOL || { type: "url" };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  if (typeof qrcode !== "undefined" && qrcode.stringToBytesFuncs)
    qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];

  var state = {
    payload: "", qr: null, logoImg: null,
    fg: "#111827", bg: "#ffffff", size: 512, margin: 4,
    ec: cfg.defaultEc || "M", style: "square", logoPercent: 22
  };

  function makeQr(payload, ec) {
    var qr = qrcode(0, ec);
    qr.addData(payload);
    qr.make();
    return qr;
  }

  /* Draw QR onto a canvas at exact pixel size. */
  function drawQr(canvas, qr, opts) {
    var count = qr.getModuleCount();
    var margin = opts.margin;
    var total = count + margin * 2;
    var size = opts.size;
    canvas.width = size; canvas.height = size;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = opts.bg;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = opts.fg;
    var cell = size / total;
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (!qr.isDark(r, c)) continue;
        var x = (c + margin) * cell, y = (r + margin) * cell;
        /* finder patterns stay square so scanners lock on reliably */
        var finder = (r < 8 && c < 8) || (r < 8 && c >= count - 8) ||
                     (r >= count - 8 && c < 8);
        if (opts.style === "dot" && !finder) {
          ctx.beginPath();
          ctx.arc(x + cell / 2, y + cell / 2, cell * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (opts.style === "rounded" && !finder) {
          var rad = cell * 0.32, pad = cell * 0.04;
          roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, rad);
          ctx.fill();
        } else {
          /* slight overlap avoids hairline gaps when scaled */
          ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
        }
      }
    }
    if (opts.logoImg) {
      var logoSize = size * (opts.logoPercent / 100);
      var padPx = logoSize * 0.14;
      var lx = (size - logoSize) / 2, ly = (size - logoSize) / 2;
      ctx.fillStyle = opts.bg;
      roundRect(ctx, lx - padPx, ly - padPx, logoSize + padPx * 2, logoSize + padPx * 2, logoSize * 0.16);
      ctx.fill();
      ctx.drawImage(opts.logoImg, lx, ly, logoSize, logoSize);
    }
    return canvas;
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function qrToSvg(qr, opts) {
    var count = qr.getModuleCount(), margin = opts.margin;
    var total = count + margin * 2;
    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + opts.size +
      '" height="' + opts.size + '" viewBox="0 0 ' + total + " " + total + '">');
    parts.push('<rect width="' + total + '" height="' + total + '" fill="' + opts.bg + '"/>');
    var d = "";
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (!qr.isDark(r, c)) continue;
        var x = c + margin, y = r + margin;
        var finder = (r < 8 && c < 8) || (r < 8 && c >= count - 8) ||
                     (r >= count - 8 && c < 8);
        if (opts.style === "dot" && !finder) {
          parts.push('<circle cx="' + (x + 0.5) + '" cy="' + (y + 0.5) + '" r="0.5" fill="' + opts.fg + '"/>');
        } else if (opts.style === "rounded" && !finder) {
          parts.push('<rect x="' + (x + 0.04) + '" y="' + (y + 0.04) + '" width="0.92" height="0.92" rx="0.3" fill="' + opts.fg + '"/>');
        } else {
          d += "M" + x + " " + y + "h1v1h-1z";
        }
      }
    }
    if (d) parts.push('<path d="' + d + '" fill="' + opts.fg + '"/>');
    if (opts.logoDataUrl) {
      var ls = total * (opts.logoPercent / 100);
      var pad = ls * 0.14, lx = (total - ls) / 2;
      parts.push('<rect x="' + (lx - pad) + '" y="' + (lx - pad) + '" width="' + (ls + pad * 2) +
        '" height="' + (ls + pad * 2) + '" rx="' + (ls * 0.16) + '" fill="' + opts.bg + '"/>');
      parts.push('<image href="' + opts.logoDataUrl + '" x="' + lx + '" y="' + lx +
        '" width="' + ls + '" height="' + ls + '"/>');
    }
    parts.push("</svg>");
    return parts.join("");
  }

  function downloadBlob(blob, filename) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function setMsg(el, text, kind) {
    if (!el) return;
    el.textContent = text || "";
    el.className = "msg" + (kind ? " msg-" + kind : "");
    el.hidden = !text;
  }

  /* ---------- single-QR editor ---------- */
  function initEditor() {
    var form = $("#qr-form");
    if (!form) return;
    var canvas = $("#qr-canvas");
    var errEl = $("#qr-error"), warnEl = $("#qr-warnings"), okEl = $("#qr-status");
    var payloadEl = $("#qr-payload");
    var logoDataUrl = null;

    function readFields() {
      var f = {};
      $$("[data-field]", form).forEach(function (el) {
        f[el.getAttribute("data-field")] =
          el.type === "checkbox" ? el.checked : el.value;
      });
      return f;
    }
    function readDesign() {
      state.fg = $("#opt-fg").value;
      state.bg = $("#opt-bg").value;
      state.ec = $("#opt-ec").value;
      state.style = $("#opt-style").value;
      state.margin = Math.max(0, Math.min(16, parseInt($("#opt-margin").value, 10) || 0));
      var sizeSel = $("#opt-size").value;
      state.size = sizeSel === "custom"
        ? Math.max(64, Math.min(4096, parseInt($("#opt-size-custom").value, 10) || 512))
        : parseInt(sizeSel, 10);
      $("#opt-size-custom-wrap").hidden = sizeSel !== "custom";
      state.logoPercent = parseInt($("#opt-logo-size").value, 10) || 22;
      $("#opt-logo-size-val").textContent = state.logoPercent + "%";
    }
    function currentOpts(sizeOverride) {
      return {
        fg: state.fg, bg: state.bg, margin: state.margin, style: state.style,
        size: sizeOverride || state.size,
        logoImg: state.logoImg, logoPercent: state.logoPercent,
        logoDataUrl: logoDataUrl
      };
    }

    function update() {
      readDesign();
      var res = QRCore.buildPayload(cfg.type, readFields());
      var warnings = QRCore.designWarnings({
        fg: state.fg, bg: state.bg, margin: state.margin,
        logoPercent: state.logoImg ? state.logoPercent : 0, ecLevel: state.ec
      });
      warnEl.innerHTML = warnings.map(function (w) {
        return "<li>" + w + "</li>";
      }).join("");
      warnEl.hidden = warnings.length === 0;
      if (res.error) {
        state.payload = ""; state.qr = null;
        setMsg(errEl, res.error, "error");
        payloadEl.textContent = "";
        drawPlaceholder(canvas);
        toggleDownloads(false);
        return;
      }
      try {
        state.qr = makeQr(res.payload, state.ec);
      } catch (e) {
        state.payload = ""; state.qr = null;
        setMsg(errEl, "Content is too long for one QR code at error correction level " +
          state.ec + ". Shorten it or choose a lower level (L holds the most).", "error");
        drawPlaceholder(canvas);
        toggleDownloads(false);
        return;
      }
      state.payload = res.payload;
      setMsg(errEl, "", "");
      payloadEl.textContent = res.payload;
      drawQr(canvas, state.qr, currentOpts(640));
      toggleDownloads(true);
    }
    function drawPlaceholder(cv) {
      cv.width = 640; cv.height = 640;
      var ctx = cv.getContext("2d");
      ctx.fillStyle = state.bg; ctx.fillRect(0, 0, 640, 640);
      ctx.strokeStyle = "#c7d2fe"; ctx.setLineDash([10, 8]); ctx.lineWidth = 3;
      ctx.strokeRect(60, 60, 520, 520);
      ctx.setLineDash([]);
      ctx.fillStyle = "#64748b";
      ctx.font = "28px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Your QR code will appear here", 320, 330);
    }
    function toggleDownloads(on) {
      ["#btn-png", "#btn-svg", "#btn-copy", "#btn-test"].forEach(function (s) {
        var b = $(s); if (b) b.disabled = !on;
      });
    }

    form.addEventListener("input", update);
    form.addEventListener("change", update);
    $("#design-controls").addEventListener("input", update);
    $("#design-controls").addEventListener("change", update);

    /* preset swatches (custom color tool) */
    $$(".swatch").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $("#opt-fg").value = btn.getAttribute("data-fg");
        $("#opt-bg").value = btn.getAttribute("data-bg");
        update();
      });
    });

    var logoInput = $("#opt-logo");
    if (logoInput) {
      logoInput.addEventListener("change", function () {
        var file = logoInput.files && logoInput.files[0];
        if (!file) return;
        if (!/^image\//.test(file.type)) {
          setMsg(errEl, "Logo must be an image file (PNG, JPG, SVG or WebP).", "error");
          return;
        }
        var reader = new FileReader();
        reader.onload = function () {
          logoDataUrl = reader.result;
          var img = new Image();
          img.onload = function () {
            state.logoImg = img;
            if (state.ec === "L" || state.ec === "M") $("#opt-ec").value = "H";
            $("#logo-controls").hidden = false;
            update();
          };
          img.onerror = function () { setMsg(errEl, "That logo image could not be read.", "error"); };
          img.src = logoDataUrl;
        };
        reader.readAsDataURL(file);
      });
      $("#btn-logo-remove").addEventListener("click", function () {
        state.logoImg = null; logoDataUrl = null; logoInput.value = "";
        $("#logo-controls").hidden = true;
        update();
      });
    }

    $("#btn-png").addEventListener("click", function () {
      if (!state.qr) return;
      var off = document.createElement("canvas");
      drawQr(off, state.qr, currentOpts(state.size));
      off.toBlob(function (blob) {
        downloadBlob(blob, cfg.filename + "-" + state.size + "px.png");
        setMsg(okEl, "PNG downloaded (" + state.size + "×" + state.size + " px).", "ok");
      }, "image/png");
    });
    $("#btn-svg").addEventListener("click", function () {
      if (!state.qr) return;
      var svg = qrToSvg(state.qr, currentOpts(state.size));
      downloadBlob(new Blob([svg], { type: "image/svg+xml" }), cfg.filename + ".svg");
      setMsg(okEl, "SVG downloaded — it scales to any print size without blurring.", "ok");
    });
    $("#btn-copy").addEventListener("click", function () {
      if (!state.payload) return;
      function done() { setMsg(okEl, "Encoded content copied to clipboard.", "ok"); }
      function fail() {
        setMsg(okEl, "Clipboard was blocked. Select the encoded content text below and press Ctrl+C (or long-press on mobile).", "error");
      }
      if (navigator.clipboard && navigator.clipboard.writeText)
        navigator.clipboard.writeText(state.payload).then(done, fail);
      else fail();
    });
    $("#btn-clear").addEventListener("click", function () {
      $$("[data-field]", form).forEach(function (el) {
        if (el.type === "checkbox") el.checked = false;
        else if (el.tagName === "SELECT") el.selectedIndex = 0;
        else el.value = "";
      });
      setMsg(okEl, "", "");
      update();
      var first = $("[data-field]", form);
      if (first) first.focus();
    });
    $("#btn-reset").addEventListener("click", function () {
      $("#opt-fg").value = "#111827"; $("#opt-bg").value = "#ffffff";
      $("#opt-ec").value = cfg.defaultEc || "M";
      $("#opt-style").value = "square";
      $("#opt-margin").value = 4;
      $("#opt-size").value = "512";
      $("#opt-logo-size").value = 22;
      state.logoImg = null; logoDataUrl = null;
      if (logoInput) logoInput.value = "";
      var lc = $("#logo-controls"); if (lc) lc.hidden = true;
      setMsg(okEl, "Design reset to defaults.", "ok");
      update();
    });

    /* scan test with lazy-loaded jsQR */
    var jsQrLoading = null;
    function loadJsQr() {
      if (window.jsQR) return Promise.resolve();
      if (jsQrLoading) return jsQrLoading;
      jsQrLoading = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = cfg.basePath + "assets/vendor/jsQR.js";
        s.onload = resolve;
        s.onerror = function () { reject(new Error("decoder failed to load")); };
        document.head.appendChild(s);
      });
      return jsQrLoading;
    }
    $("#btn-test").addEventListener("click", function () {
      if (!state.qr) return;
      setMsg(okEl, "Testing scan…", "");
      loadJsQr().then(function () {
        var off = document.createElement("canvas");
        drawQr(off, state.qr, currentOpts(640));
        var ctx = off.getContext("2d");
        var img = ctx.getImageData(0, 0, off.width, off.height);
        var decoded = window.jsQR(img.data, img.width, img.height);
        if (decoded && decoded.data === state.payload) {
          setMsg(okEl, "Scan test passed — decoded content matches exactly: " +
            truncate(decoded.data, 120), "ok");
        } else if (decoded) {
          setMsg(okEl, "Decoder read something different: " + truncate(decoded.data, 120) +
            " — check colors, margin and logo size.", "error");
        } else {
          setMsg(okEl, "Decoder could not read this design. Increase contrast/margin, shrink the logo, or use square style, then test again.", "error");
        }
      }).catch(function () {
        setMsg(okEl, "Scan-test decoder could not load. You can still test with your phone camera.", "error");
      });
    });
    function truncate(s, n) { return s.length > n ? s.slice(0, n) + "…" : s; }

    update();
  }

  /* ---------- bulk generator ---------- */
  function initBulk() {
    var input = $("#bulk-input");
    if (!input) return;
    var errEl = $("#qr-error"), okEl = $("#qr-status"), listEl = $("#bulk-list");
    var countEl = $("#bulk-count");

    function readDesign() {
      return {
        fg: $("#opt-fg").value, bg: $("#opt-bg").value,
        ec: $("#opt-ec").value, style: $("#opt-style").value,
        margin: Math.max(0, Math.min(16, parseInt($("#opt-margin").value, 10) || 0)),
        size: parseInt($("#opt-size").value, 10) || 512
      };
    }
    function refreshCount() {
      var parsed = QRCore.parseBulk(input.value);
      countEl.textContent = parsed.rows.length
        ? parsed.rows.length + " QR code(s) ready" +
          (parsed.errors.length ? " · " + parsed.errors.length + " line(s) skipped" : "")
        : "No entries yet — paste one URL or text per line.";
      $("#btn-bulk-zip").disabled = parsed.rows.length === 0;
      return parsed;
    }
    input.addEventListener("input", refreshCount);

    $("#bulk-file").addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        input.value = String(reader.result || "");
        refreshCount();
        setMsg(okEl, "Loaded " + file.name + ". Review the lines, then download the ZIP.", "ok");
      };
      reader.onerror = function () { setMsg(errEl, "That file could not be read.", "error"); };
      reader.readAsText(file);
    });
    $("#btn-bulk-sample").addEventListener("click", function () {
      input.value = "name,content\nHomepage,https://example.com\n" +
        "Menu,https://example.com/menu\nWi-Fi guest,WIFI:T:WPA;S:GuestWiFi;P:welcome123;;\n" +
        "https://example.com/contact";
      refreshCount();
    });
    $("#btn-clear").addEventListener("click", function () {
      input.value = ""; listEl.innerHTML = "";
      setMsg(errEl, "", ""); setMsg(okEl, "", "");
      refreshCount();
    });

    $("#btn-bulk-zip").addEventListener("click", function () {
      var parsed = refreshCount();
      var rows = parsed.rows;
      if (!rows.length) return;
      if (rows.length > 200) {
        setMsg(errEl, "Please keep each batch to 200 codes or fewer so your browser stays responsive. You pasted " + rows.length + ".", "error");
        return;
      }
      var d = readDesign();
      var warnings = QRCore.designWarnings({ fg: d.fg, bg: d.bg, margin: d.margin, logoPercent: 0, ecLevel: d.ec });
      var warnEl = $("#qr-warnings");
      warnEl.innerHTML = warnings.map(function (w) { return "<li>" + w + "</li>"; }).join("");
      warnEl.hidden = warnings.length === 0;

      setMsg(okEl, "Generating " + rows.length + " QR codes…", "");
      listEl.innerHTML = "";
      var files = [], used = {}, failures = [];
      var i = 0;
      function step() {
        var end = Math.min(i + 10, rows.length);
        for (; i < end; i++) {
          var row = rows[i];
          var base = QRCore.sanitizeFilename(row.name, "qr-" + (i + 1));
          var name = base, n = 2;
          while (used[name]) name = base + "-" + (n++);
          used[name] = true;
          try {
            var qr = makeQr(row.content, d.ec);
            var off = document.createElement("canvas");
            drawQr(off, qr, {
              fg: d.fg, bg: d.bg, margin: d.margin, style: d.style,
              size: d.size, logoImg: null, logoPercent: 0
            });
            var dataUrl = off.toDataURL("image/png");
            var bin = atob(dataUrl.split(",")[1]);
            var bytes = new Uint8Array(bin.length);
            for (var j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
            files.push({ name: name + ".png", data: bytes });
            if (files.length <= 12) {
              var li = document.createElement("li");
              var img = document.createElement("img");
              img.src = dataUrl; img.alt = "QR code for " + row.content;
              img.width = 72; img.height = 72;
              var span = document.createElement("span");
              span.textContent = name + ".png — " + row.content;
              li.appendChild(img); li.appendChild(span);
              listEl.appendChild(li);
            }
          } catch (e) {
            failures.push("Line " + (i + 1) + " (\"" + row.content.slice(0, 40) +
              "\") is too long for one QR code at level " + d.ec + ".");
          }
        }
        if (i < rows.length) { setTimeout(step, 0); return; }
        if (!files.length) {
          setMsg(errEl, failures.join(" ") || "Nothing could be generated.", "error");
          setMsg(okEl, "", "");
          return;
        }
        var zip = ZipStore.createZip(files);
        downloadBlob(new Blob([zip], { type: "application/zip" }), "qr-codes.zip");
        setMsg(okEl, "ZIP downloaded with " + files.length + " PNG QR code(s) at " +
          d.size + "×" + d.size + " px." +
          (failures.length ? " Skipped: " + failures.join(" ") : ""), "ok");
        setMsg(errEl, "", "");
      }
      step();
    });
    refreshCount();
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (cfg.type === "bulk") initBulk();
    else initEditor();
  });
})();
