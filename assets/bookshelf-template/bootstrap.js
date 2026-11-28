// Runtime data belongs to this shelf; the distributable contains no personal volumes.
const config = window.bookshelfConfig;
window.bookshelfIssues = {};
window.bookshelfUpcoming = {};
window.readingCornerPhotos = {left:"art/left.svg", center:"art/center.svg", right:"art/right.svg"};

function localURL(path, base = location.href) {
  if (typeof path !== "string" || !path || /^(?:[a-z]+:|\/|\\)/i.test(path) || path.split(/[\\/]/).includes("..")) {
    throw new Error("册内资源须使用相对路径：" + path);
  }
  const url = new URL(path, base);
  if (url.origin !== location.origin) throw new Error("资源必须与书架一起保存");
  return url.href;
}
async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("无法读取册子清单：" + response.status);
  return response.json();
}
async function script(path) {
  return new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = path; el.onload = resolve;
    el.onerror = () => reject(new Error("组件未能加载：" + path));
    document.body.append(el);
  });
}
const layoutFor = page => page.layout || (page.photos?.length > 2 ? "triptych" : page.photos?.length === 2 ? "family" : page.photos?.length === 1 ? "portrait" : "journal");
function chronology(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return n < 10000 ? n * 10000 : n < 1000000 ? n * 100 : n;
}
async function loadVolume(entry) {
  if (!Number.isInteger(entry.slot) || entry.slot < 1 || entry.slot > config.slots || window.bookshelfIssues[entry.slot] || window.bookshelfUpcoming[entry.slot]) {
    throw new Error("书位无效或重复：" + entry.slot);
  }
  if (!entry.manifest) {
    if (!entry.title) throw new Error("已登记书位缺少标题");
    window.bookshelfUpcoming[entry.slot] = {title:entry.title, date:entry.date || "", chronology:chronology(entry.chronology)};
    return;
  }
  const manifestURL = localURL(entry.manifest);
  const data = await json(manifestURL);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.id || "") || !data.title || !data.cover || !Array.isArray(data.pages) || !data.pages.length) {
    throw new Error("册子清单缺少 id、书名、封面或内页");
  }
  if (Object.values(window.bookshelfIssues).some(issue => issue.edition.storageKey === data.id)) throw new Error("册子 id 重复：" + data.id);
  const ref = path => localURL(path, manifestURL);
  const date = data.date_label || [data.date_start, data.date_end !== data.date_start ? data.date_end : ""].filter(Boolean).join(" — ");
  const pages = data.pages.map((p, i) => ({
    ...p,
    id:p.id || "page-" + (i + 1), type:layoutFor(p),
    photos:(p.photos || []).map((path,j) => [ref(path), p.photo_captions?.[j] || p.caption || p.title || "旅行照片"]),
    video:!!p.video, videoStart:p.video_start_seconds || 0
  }));
  if (pages[0].type !== "cover") pages.unshift({
    id:"cover", type:"cover", title:data.title, subtitle:data.subtitle || "",
    text:data.cover_text || "", caption:date, photos:[[ref(data.cover), data.title + "封面"]]
  });
  if (new Set(pages.map(p => p.id)).size !== pages.length) throw new Error("本册页面 id 重复：" + data.id);
  let exportStyles = "";
  if (data.stylesheet) {
    const styleURL = ref(data.stylesheet), response = await fetch(styleURL);
    if (!response.ok) throw new Error("无法读取本册样式");
    exportStyles = (await response.text()).replace(/url\((['"]?)([^)'"\s]+)\1\)/g, (_,quote,path) => 'url("' + localURL(path,styleURL) + '")');
    const style = document.createElement("style"); style.textContent = exportStyles; document.head.append(style);
  }
  const edition = {
    title:data.title, storageKey:data.id, textRevision:data.text_revision || data.textRevision || "", pages,
    contents:data.contents || pages.map((p,i) => [i+1,p.title || "影像 " + (i+1)]),
    photos:path => path, exportStyles,
    exportMaxEdge:data.export_max_edge || null
  };
  window.bookshelfIssues[entry.slot] = {
    edition, chronology:chronology(entry.chronology ?? data.chronology ?? (data.date_start || "").replaceAll("-", "")),
    year:(data.date_start || "").slice(0,4), subtitle:data.subtitle || "",
    activity:data.activity || "", spineDate:data.spine_date || (data.date_start ? data.date_start.slice(0,7).replace("-", ".") : date),
    coverDate:date, coverTexture:ref(data.shelf_cover || data.cover),
    coverIsComposed:!!data.shelf_cover,
    video:data.video?.file ? ref(data.video.file) : null, videoLabel:data.video?.label
  };
}

try {
  if (location.protocol === "file:") throw new Error("请先运行此文件夹中的“启动书架.py”或“启动书架.command”");
  document.querySelector(".shelf-heading h1").textContent = config.title;
  document.querySelector(".shelf-heading .caption").textContent = config.subtitle;
  document.title = config.title + " · " + config.subtitle;
  for (const entry of config.volumes) await loadVolume(entry);
  for (const path of ["vendor/html2canvas.min.js", "vendor/jspdf.umd.min.js", "portable-assets.js", "bookshelf-tools.js", "reader.js", "text-backup.js", "shelf.bundle.js"]) await script(path);
  const requested = Number(new URLSearchParams(location.search).get("issue"));
  if (window.bookshelfIssues[requested]) {
    const button = document.getElementById("open-book");
    button.dataset.slot = requested; button.click();
  }
  document.documentElement.dataset.ready = "true";
} catch (error) {
  document.getElementById("shelf-title").textContent = "书架暂未打开";
  document.getElementById("shelf-note").textContent = error.message;
  document.documentElement.dataset.error = error.message;
  console.error(error);
}
