/* QR Tools Hub core: payload builders + validation.
   Pure functions, no DOM. Also loadable in Node for tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.QRCore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function trim(v) { return (v == null ? "" : String(v)).trim(); }
  function digits(v) { return trim(v).replace(/[^\d]/g, ""); }

  /* Escape special chars for Wi-Fi / vCard style payloads: \ ; , : " */
  function escapeSpecial(v) {
    return String(v).replace(/([\\;,:"])/g, "\\$1");
  }
  function escapeVCard(v) {
    return String(v).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n")
      .replace(/,/g, "\\,").replace(/;/g, "\\;");
  }

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function normalizeUrl(v) {
    v = trim(v);
    if (!v) return { error: "Please enter a website URL." };
    if (/\s/.test(v)) return { error: "URL cannot contain spaces." };
    var url = v;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url)) url = "https://" + url;
    var m = url.match(/^https?:\/\/([^/?#]+)([/?#].*)?$/i);
    if (!m) return { error: "That does not look like a valid website URL." };
    var host = m[1].split("@").pop().split(":")[0];
    if (!/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$/.test(host) && host !== "localhost")
      return { error: "Please enter a full domain, for example example.com" };
    return { payload: url };
  }

  function buildPayload(type, f) {
    f = f || {};
    switch (type) {
      case "url": {
        if (!trim(f.content)) return { error: "Please enter a website URL first." };
        return normalizeUrl(f.content);
      }
      case "color": case "logo": {
        var content = trim(f.content);
        if (!content) return { error: "Please enter a URL or text first." };
        if (/^(https?:\/\/|www\.)/i.test(content) || /^[a-zA-Z0-9-]+(\.[a-zA-Z]{2,})(\/\S*)?$/.test(content))
          return normalizeUrl(content);
        return { payload: content };
      }
      case "text": {
        var t = f.content == null ? "" : String(f.content);
        if (!trim(t)) return { error: "Please enter some text first." };
        return { payload: t };
      }
      case "wifi": {
        var ssid = trim(f.ssid);
        if (!ssid) return { error: "Please enter your Wi-Fi network name (SSID)." };
        var enc = trim(f.encryption) || "WPA";
        if (["WPA", "WEP", "nopass"].indexOf(enc) === -1) enc = "WPA";
        var p = "WIFI:T:" + enc + ";S:" + escapeSpecial(ssid) + ";";
        if (enc !== "nopass") {
          if (!f.password) return { error: "Please enter the Wi-Fi password, or choose \"No password\"." };
          p += "P:" + escapeSpecial(f.password) + ";";
        }
        if (f.hidden) p += "H:true;";
        return { payload: p + ";" };
      }
      case "email": {
        var addr = trim(f.email);
        if (!EMAIL_RE.test(addr)) return { error: "Please enter a valid email address." };
        var q = [];
        if (trim(f.subject)) q.push("subject=" + encodeURIComponent(f.subject));
        if (trim(f.body)) q.push("body=" + encodeURIComponent(f.body));
        return { payload: "mailto:" + addr + (q.length ? "?" + q.join("&") : "") };
      }
      case "whatsapp": {
        var num = digits(f.phone);
        if (num.length < 7 || num.length > 15)
          return { error: "Enter the WhatsApp number with country code, digits only (7–15 digits)." };
        var msg = trim(f.message);
        return { payload: "https://wa.me/" + num + (msg ? "?text=" + encodeURIComponent(msg) : "") };
      }
      case "phone": {
        var ph = trim(f.phone).replace(/[\s()-]/g, "");
        if (!/^\+?\d{5,15}$/.test(ph))
          return { error: "Enter a valid phone number, ideally with country code like +1 555 123 4567." };
        return { payload: "tel:" + ph };
      }
      case "sms": {
        var sn = trim(f.phone).replace(/[\s()-]/g, "");
        if (!/^\+?\d{5,15}$/.test(sn))
          return { error: "Enter a valid mobile number, ideally with country code." };
        var sm = f.message == null ? "" : String(f.message);
        return { payload: "SMSTO:" + sn + (trim(sm) ? ":" + sm : "") };
      }
      case "vcard": {
        var name = trim(f.name);
        if (!name) return { error: "Please enter the contact name." };
        if (f.email && !EMAIL_RE.test(trim(f.email)))
          return { error: "That email address does not look valid." };
        var parts = name.split(/\s+/);
        var last = parts.length > 1 ? parts[parts.length - 1] : "";
        var first = parts.length > 1 ? parts.slice(0, -1).join(" ") : name;
        var lines = ["BEGIN:VCARD", "VERSION:3.0",
          "N:" + escapeVCard(last) + ";" + escapeVCard(first) + ";;;"];
        lines.push("FN:" + escapeVCard(name));
        if (trim(f.org)) lines.push("ORG:" + escapeVCard(trim(f.org)));
        if (trim(f.title)) lines.push("TITLE:" + escapeVCard(trim(f.title)));
        if (trim(f.phone)) lines.push("TEL;TYPE=CELL:" + trim(f.phone).replace(/[\s()-]/g, ""));
        if (trim(f.email)) lines.push("EMAIL:" + trim(f.email));
        if (trim(f.website)) {
          var w = normalizeUrl(f.website);
          if (w.error) return { error: "Website: " + w.error };
          lines.push("URL:" + w.payload);
        }
        if (trim(f.address)) lines.push("ADR:;;" + escapeVCard(trim(f.address)) + ";;;;");
        lines.push("END:VCARD");
        return { payload: lines.join("\r\n") };
      }
      case "maps": {
        var lat = trim(f.lat), lng = trim(f.lng), query = trim(f.query);
        if (lat || lng) {
          var la = parseFloat(lat), ln = parseFloat(lng);
          if (isNaN(la) || la < -90 || la > 90)
            return { error: "Latitude must be a number between -90 and 90." };
          if (isNaN(ln) || ln < -180 || ln > 180)
            return { error: "Longitude must be a number between -180 and 180." };
          return { payload: "https://www.google.com/maps/search/?api=1&query=" + la + "," + ln };
        }
        if (!query) return { error: "Enter a place name/address, or latitude and longitude." };
        return { payload: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query) };
      }
      default:
        return { error: "Unknown QR type." };
    }
  }

  /* ---- color helpers ---- */
  function hexToRgb(hex) {
    var m = String(hex).replace("#", "").match(/^([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return null;
    var h = m[1];
    if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }
  function luminance(rgb) {
    function ch(c) { c = c / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(rgb.r) + 0.7152 * ch(rgb.g) + 0.0722 * ch(rgb.b);
  }
  function contrastRatio(fg, bg) {
    var a = hexToRgb(fg), b = hexToRgb(bg);
    if (!a || !b) return 0;
    var l1 = luminance(a), l2 = luminance(b);
    if (l1 < l2) { var t = l1; l1 = l2; l2 = t; }
    return (l1 + 0.05) / (l2 + 0.05);
  }
  function designWarnings(opts) {
    var w = [];
    var ratio = contrastRatio(opts.fg, opts.bg);
    var fg = hexToRgb(opts.fg), bg = hexToRgb(opts.bg);
    if (fg && bg && luminance(fg) > luminance(bg))
      w.push("Your QR color is lighter than the background. Many scanners struggle with inverted codes — dark code on a light background scans best.");
    else if (ratio > 0 && ratio < 3)
      w.push("Low contrast (" + ratio.toFixed(1) + ":1). Choose a darker QR color or lighter background so scanners can read it reliably.");
    else if (ratio >= 3 && ratio < 4.5)
      w.push("Contrast is only " + ratio.toFixed(1) + ":1. It may scan, but a darker code color is safer for print.");
    if (opts.margin != null && opts.margin < 2)
      w.push("Margin is very small. Keep at least 2–4 modules of quiet zone around the code, especially for print.");
    if (opts.logoPercent && opts.logoPercent > 30)
      w.push("Logo covers more than 30% of the code. Shrink it and use error correction level H.");
    if (opts.logoPercent && opts.ecLevel && opts.ecLevel !== "H" && opts.ecLevel !== "Q")
      w.push("With a logo, use error correction level Q or H so the covered modules can be recovered.");
    return w;
  }

  /* ---- bulk parsing ---- */
  function parseCsvLine(line) {
    var out = [], cur = "", inQ = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (inQ) {
        if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
        else cur += c;
      } else if (c === '"') inQ = true;
      else if (c === ",") { out.push(cur); cur = ""; }
      else cur += c;
    }
    out.push(cur);
    return out.map(function (s) { return s.trim(); });
  }
  /* Each non-empty line: either "content" or CSV "name,content".
     A header row name,content / filename,url etc. is skipped. */
  function parseBulk(text) {
    var rows = [], errors = [];
    var lines = String(text || "").split(/\r?\n/);
    lines.forEach(function (line, idx) {
      if (!trim(line)) return;
      var cells = parseCsvLine(line);
      var name = "", content = "";
      if (cells.length >= 2 && cells[1]) { name = cells[0]; content = cells.slice(1).join(","); }
      else content = cells[0];
      if (idx === 0 && /^(name|filename|file|title)$/i.test(name) &&
          /^(content|url|text|link|data)$/i.test(content)) return;
      if (!trim(content)) { errors.push("Line " + (idx + 1) + ": empty content skipped."); return; }
      rows.push({ name: name, content: trim(content) });
    });
    return { rows: rows, errors: errors };
  }
  function sanitizeFilename(name, fallback) {
    var s = trim(name).replace(/[^\w\- ]+/g, "").replace(/\s+/g, "-").replace(/^-+|-+$/g, "");
    return (s || fallback || "qr-code").slice(0, 60);
  }

  return {
    buildPayload: buildPayload, normalizeUrl: normalizeUrl,
    escapeSpecial: escapeSpecial, escapeVCard: escapeVCard,
    hexToRgb: hexToRgb, contrastRatio: contrastRatio,
    designWarnings: designWarnings, parseBulk: parseBulk,
    parseCsvLine: parseCsvLine, sanitizeFilename: sanitizeFilename
  };
});
