(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const storageKey = "private-bookshelf:text:v2:" + window.bookshelfConfig.id;
  const fields = {title:"标题",subtitle:"副标题",kicker:"日期 / 眉题",text:"正文",caption:"图注 / 日期"};
  const original = new Map();
  let saved = {}, editingSlot, editingPage, exporting = false;
  try { saved = JSON.parse(localStorage.getItem(storageKey) || "{}"); } catch (_) { saved = {}; }
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) saved = {};
  const keyFor = slot => { const e=window.bookshelfIssues[slot].edition; return (e.storageKey || e.title)+(e.textRevision ? ":"+e.textRevision : ""); };
  for (const [slot, issue] of Object.entries(window.bookshelfIssues)) {
    original.set(slot, structuredClone(issue.edition.pages));
    const changes = saved[keyFor(slot)];
    if (!changes || typeof changes !== "object") continue;
    issue.edition.pages.forEach((p, index) => {
      const patch = changes[p.id || String(index)];
      if (!patch || typeof patch !== "object") return;
      for (const name of Object.keys(fields)) if (typeof patch[name] === "string") p[name] = patch[name];
      if (p.source && typeof patch.sourceLabel === "string") p.source[0] = patch.sourceLabel;
      p.photos.forEach((photo, i) => { if (typeof patch["photo"+i] === "string") photo[1] = patch["photo"+i]; });
    });
  }

  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function button(id, label, parent) {
    const el = element("button", label); el.id = id; el.type = "button"; parent.append(el); return el;
  }
  const shelfButton = button("download-shelf", "下载电子书 ↓", document.querySelector(".shelf-actions"));
  function syncShelfDownload() {
    const slot = Number($("open-book").dataset.slot) || 0;
    shelfButton.disabled = $("open-book").disabled || !window.bookshelfIssues[slot];
    shelfButton.hidden = !window.bookshelfIssues[slot] || $("open-book").hidden;
  }
  new MutationObserver(syncShelfDownload).observe($("open-book"), {attributes:true,attributeFilter:["disabled","data-slot","hidden"]});
  syncShelfDownload();
  const actions = element("div", "", "reader-tools");
  button("edit-text", "编辑文字", actions);
  button("download-reader", "下载电子书 ↓", actions);
  actions.append($("toc-open"));
  document.querySelector(".reader-bar").append(actions);

  const editor = element("dialog", "", "reader-dialog text-editor"); editor.id = "text-editor";
  editor.setAttribute("aria-labelledby", "text-editor-title");
  const head = element("div", "", "dialog-bar");
  const heading = element("strong", "编辑文字"); heading.id = "text-editor-title"; head.append(heading);
  button("close-editor", "关闭", head); editor.append(head);
  const note = element("p", "修改保存在当前浏览器中。下载电子书会带上最新文字；清理浏览器数据前请先下载备份。", "tools-note"); editor.append(note);
  const pageLabel = element("label", "选择页码", "page-picker");
  const picker = element("select"); picker.id = "edit-page"; pageLabel.append(picker); editor.append(pageLabel);
  const form = element("form"); form.id = "text-form";
  const inputs = element("div", "", "text-fields"); form.append(inputs);
  form.append(element("p", "文字较长时，保存后请检查本页排版。", "tools-note"));
  const footer = element("div", "", "editor-footer");
  const save = button("save-text", "保存文字", footer); save.type = "submit";
  button("reset-text", "恢复本页原文", footer); form.append(footer); editor.append(form);
  const status = element("p", "", "tools-status"); status.setAttribute("role", "status"); editor.append(status); document.body.append(editor);
  function populate() {
    const data = window.bookshelfIssues[editingSlot].edition.pages[editingPage];
    const baseline = original.get(String(editingSlot))[editingPage];
    inputs.replaceChildren();
    const values = Object.entries(fields).filter(([key]) => typeof data[key] === "string" || typeof baseline[key] === "string").map(([key, label]) => [key, label, data[key] || ""]);
    if (data.source) values.push(["sourceLabel", "资料来源名称", data.source[0]]);
    data.photos.forEach((photo, i) => values.push(["photo"+i, "照片 "+(i+1)+" 描述", photo[1]]));
    for (const [key, label, value] of values) {
      const field = element("label", label, "text-field");
      const input = element("textarea"); input.name = key; input.value = value;
      input.rows = key === "text" ? 6 : 2; field.append(input); inputs.append(field);
    }
    status.textContent = "";
    if (!values.length) inputs.append(element("p", "本页没有文字。"));
  }
  function openEditor() {
    editingSlot = window.bookshelfReader.slot;
    editingPage = window.bookshelfReader.page - 1;
    const edition = window.bookshelfIssues[editingSlot].edition;
    heading.textContent = "编辑文字 · "+edition.title;
    picker.replaceChildren(...edition.pages.map((p, i) => {
      const option = element("option", "第 "+(i+1)+" 页 · "+(p.title || p.caption || "影像")); option.value = i; return option;
    }));
    picker.value = editingPage; populate(); editor.showModal();
  }
  function persist(patch) {
    const next = structuredClone(saved), issueKey = keyFor(editingSlot);
    const pageKey = window.bookshelfIssues[editingSlot].edition.pages[editingPage].id || String(editingPage);
    next[issueKey] = {...next[issueKey], [pageKey]: patch};
    try { localStorage.setItem(storageKey, JSON.stringify(next)); }
    catch (_) { status.textContent = "保存失败：浏览器存储不可用。请保留当前文字，检查存储权限后重试。"; return false; }
    saved = next;
    const p = window.bookshelfIssues[editingSlot].edition.pages[editingPage];
    for (const key of Object.keys(fields)) if (typeof patch[key] === "string") p[key] = patch[key];
    if (p.source && typeof patch.sourceLabel === "string") p.source[0] = patch.sourceLabel;
    p.photos.forEach((photo, i) => { if (typeof patch["photo"+i] === "string") photo[1] = patch["photo"+i]; });
    window.bookshelfReader.showPage(editingPage+1);
    status.textContent = "已保存 · 第 "+(editingPage+1)+" 页";
    return true;
  }
  $("edit-text").onclick = openEditor;
  $("close-editor").onclick = () => editor.close();
  // Save is explicit; switching pages cannot silently discard an unfinished edit.
  let dirty = false;
  inputs.addEventListener("input", () => { dirty = true; });
  picker.onchange = () => {
    if (dirty) { picker.value = editingPage; status.textContent = "请先保存当前页文字，再切换页码。"; return; }
    editingPage = Number(picker.value); populate();
  };
  editor.addEventListener("close", () => { dirty = false; });
  form.onsubmit = event => {
    event.preventDefault();
    if (persist(Object.fromEntries(new FormData(form)))) dirty = false;
  };
  $("reset-text").onclick = () => {
    const p = original.get(String(editingSlot))[editingPage];
    const patch = {};
    for (const key of Object.keys(fields)) if (typeof p[key] === "string") patch[key] = p[key];
    if (p.source) patch.sourceLabel = p.source[0];
    p.photos.forEach((photo, i) => { patch["photo"+i] = photo[1]; });
    if (persist(patch)) { populate(); dirty = false; status.textContent = "已恢复并保存本页原文。"; }
  };

  const download = element("dialog", "", "reader-dialog ebook-dialog"); download.id = "ebook-dialog";
  download.setAttribute("aria-labelledby", "ebook-title");
  const downloadHead = element("div", "", "dialog-bar");
  const downloadTitle = element("strong"); downloadTitle.id = "ebook-title"; downloadHead.append(downloadTitle);
  const closeDownload = button("close-download", "关闭", downloadHead); download.append(downloadHead);
  download.append(element("p", "整本导出，包含封面、照片和已保存的文字。", "tools-note"));
  const downloadActions = element("div", "", "download-options");
  const pdfButton = button("download-pdf", "下载 PDF 电子书", downloadActions);
  const htmlButton = button("download-html", "下载离线翻页版 HTML", downloadActions); download.append(downloadActions);
  download.append(element("p", "PDF 适合阅读和打印；HTML 包含整本照片，可在浏览器离线翻阅。视频仍在书架观看。", "tools-note"));
  const progress = element("p", "", "tools-status"); progress.setAttribute("role", "status"); download.append(progress); document.body.append(download);
  let downloadSlot;
  function openDownload(slot) {
    if (exporting) return;
    if (!window.bookshelfIssues[slot]) return;
    downloadSlot = slot;
    const edition = window.bookshelfIssues[slot].edition;
    downloadTitle.textContent = "下载电子书 · "+edition.title;
    progress.textContent = "共 "+edition.pages.length+" 页"; download.showModal();
  }
  shelfButton.onclick = () => openDownload(Number($("open-book").dataset.slot) || 0);
  $("download-reader").onclick = () => openDownload(window.bookshelfReader.slot);
  closeDownload.onclick = () => { if (!exporting) download.close(); };
  download.addEventListener("cancel", event => { if (exporting) event.preventDefault(); });
  function saveFile(blob, name) {
    const url = URL.createObjectURL(blob), link = element("a");
    link.href = url; link.download = name; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  async function loadImages(root) {
    await Promise.all([...root.querySelectorAll("img")].map(img => img.decode().catch(() => { throw new Error("照片无法读取："+img.getAttribute("src")); })));
    await document.fonts.ready;
  }
  async function loadExportAssets(slot) {
    if (window.bookExportAssets?.[slot]) return;
    progress.textContent = "正在准备本册照片…";
    window.bookExportAssets ||= {};
    window.bookExportAssets[slot] = await window.bookshelfPortableAssets.generic(slot);
  }
  function exportSheets(slot) {
    const assets = window.bookExportAssets[slot];
    return window.bookshelfIssues[slot].edition.pages.map((_, i) => {
      const sheet = window.bookshelfReader.makePage(slot, i+1);
      for (const img of sheet.querySelectorAll("img")) {
        const data = assets.photos[img.getAttribute("src")];
        if (!data) throw new Error("本册照片包需要更新");
        img.src = data;
      }
      return sheet;
    });
  }
  function cleanSheet(sheet) {
    sheet.querySelectorAll(".play-link").forEach(el => el.remove());
    sheet.querySelectorAll("button.frame").forEach(frame => { const div = element("div", "", frame.className); div.append(...frame.childNodes); frame.replaceWith(div); });
    return sheet;
  }
  async function asDataURL(img) {
    // Canvas keeps exports independent of the original photo directory, including file:// use.
    await img.decode();
    const canvas = document.createElement("canvas");
    const scale = 1;
    canvas.width = Math.round(img.naturalWidth*scale); canvas.height = Math.round(img.naturalHeight*scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", .92);
  }
  const escapeText = text => text.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  async function downloadHTML(slot) {
    const issue = window.bookshelfIssues[slot], sheets = exportSheets(slot).map(cleanSheet), cache = new Map();
    for (let i=0; i<sheets.length; i++) {
      progress.textContent = "正在打包照片 · "+(i+1)+" / "+sheets.length;
      for (const img of sheets[i].querySelectorAll("img")) {
        const url = img.src;
        if (!cache.has(url)) cache.set(url, await asDataURL(img));
        img.src = cache.get(url);
      }
    }
    const title = escapeText(issue.edition.title+" · "+issue.year);
    const html = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>'+window.bookExportAssets[slot].styles+`
      body{margin:0;background:#252921;color:#f6f0e5;font:15px -apple-system,"PingFang SC",sans-serif}*{box-sizing:border-box}h2,p{margin:0}button{font:inherit;cursor:pointer}a{color:inherit}
      header,footer{display:flex;gap:16px;align-items:center;justify-content:center;padding:12px;flex-wrap:wrap}header button,footer button{background:none;border:1px solid #a9a58e;color:inherit;padding:7px 12px}
      main{--page-w:min(calc((100vw - 32px)/2),calc((100svh - 130px)*.75),600px);--page-h:calc(var(--page-w)*4/3);--paper:#f0ece1;--dark-ink:#252922;--song:"Songti SC","Noto Serif SC",serif;--sans:-apple-system,"PingFang SC",sans-serif;display:flex;justify-content:center;min-height:var(--page-h)}
      .sheet{flex-shrink:0}.sheet[hidden]{display:none}.frame img{max-width:none}header span{font-size:13px}footer output{min-width:6em;text-align:center}
      @media(max-width:760px){main{--page-w:min(calc(100vw - 24px),calc((100svh - 142px)*.75));}.sheet{box-shadow:none}}
      @page{size:150mm 200mm;margin:0}@media print{html,body{margin:0;background:white}header,footer{display:none}main{display:block;--page-w:150mm;--page-h:200mm}.sheet,.sheet[hidden]{display:block!important;break-after:page;break-inside:avoid;box-shadow:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}.sheet:last-child{break-after:auto}}
      </style><header><strong>`+title+'</strong><span>离线电子书 · '+sheets.length+' 页</span><button onclick="window.print()">打印 / 另存 PDF</button></header><main>'+sheets.map(sheet=>sheet.outerHTML).join("")+'</main><footer><button id="prev">← 上一页</button><output id="count"></output><button id="next">下一页 →</button></footer><script>'+`
      const sheets=[...document.querySelectorAll('.sheet')],mobile=matchMedia('(max-width:760px)');let page=0;
      function spread(){if(mobile.matches||page===0||page===sheets.length-1)return[page];const start=page%2===1?page:page-1;return[start,start+1].filter(i=>i<sheets.length)}
      function render(){const group=spread();sheets.forEach((sheet,i)=>sheet.hidden=!group.includes(i));document.getElementById('count').textContent=group.map(i=>i+1).join('–')+' / '+sheets.length;document.getElementById('prev').disabled=group[0]===0;document.getElementById('next').disabled=group.at(-1)===sheets.length-1}
      function step(direction){const group=spread();page=Math.max(0,Math.min(sheets.length-1,direction>0?group.at(-1)+1:group[0]-1));render()}
      document.getElementById('prev').onclick=()=>step(-1);document.getElementById('next').onclick=()=>step(1);document.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}});mobile.addEventListener('change',render);render();
      `+'</script></html>';
    saveFile(new Blob([html], {type:"text/html;charset=utf-8"}), issue.edition.title+"_"+issue.year+"_离线电子书.html");
  }
  async function downloadPDF(slot) {
    if (!window.html2canvas || !window.jspdf) throw new Error("PDF 组件未加载，请刷新后重试。");
    const issue = window.bookshelfIssues[slot];
    const host = element("div", "", "ebook-export");
    // Keep sheets attached and laid out at a fixed book size, independent of the reader viewport.
    host.style.cssText = "position:absolute;left:0;top:0;z-index:-10000;--page-w:600px;--page-h:800px;--paper:#f0ece1;--dark-ink:#252922;pointer-events:none";
    document.body.append(host);
    const pdf = new window.jspdf.jsPDF({orientation:"portrait",unit:"mm",format:[150,200],compress:true});
    pdf.setProperties({title:issue.edition.title+" · "+issue.year,creator:"私人影像书架"});
    try {
      const sheets = exportSheets(slot).map(cleanSheet);
      for (let i=0; i<sheets.length; i++) {
        progress.textContent = "正在生成 PDF · "+(i+1)+" / "+sheets.length;
        const sheet = sheets[i]; host.replaceChildren(sheet); await loadImages(sheet);
        // html2canvas does not implement object-fit or container units. Resolve them using the live layout.
        sheet.querySelectorAll("*").forEach(el => {
          const css = getComputedStyle(el);
          el.style.fontSize = css.fontSize; el.style.lineHeight = css.lineHeight; el.style.letterSpacing = css.letterSpacing;
        });
        const imgData = await Promise.all([...sheet.querySelectorAll("img")].map(async img => ({img, data:await asDataURL(img)})));
        for (const {img,data} of imgData) {
          img.src=data;
          if (img.closest(".split")) continue;
          const css=getComputedStyle(img), rect=img.getBoundingClientRect(), natural=img.naturalWidth/img.naturalHeight;
          let w=rect.width,h=w/natural;
          if ((css.objectFit==="cover" && h<rect.height) || (css.objectFit==="contain" && h>rect.height)) {h=rect.height;w=h*natural;}
          const position=css.objectPosition.split(" ");
          const x=parseFloat(position[0])/100, y=parseFloat(position[1]||position[0])/100;
          img.style.cssText += `;position:absolute;width:${w}px;height:${h}px;left:${(rect.width-w)*x}px;top:${(rect.height-h)*y}px;max-width:none`;
        }
        const canvas = await window.html2canvas(sheet, {scale:2,width:600,height:800,backgroundColor:getComputedStyle(sheet).backgroundColor,logging:false,allowTaint:false,foreignObjectRendering:true});
        if (i) pdf.addPage([150,200],"portrait");
        pdf.addImage(canvas.toDataURL("image/jpeg",.94), "JPEG",0,0,150,200,undefined,"FAST");
        canvas.width=canvas.height=0;
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      saveFile(pdf.output("blob"),issue.edition.title+"_"+issue.year+"_电子书.pdf");
    } finally { host.remove(); }
  }
  async function runExport(kind) {
    if (exporting) return;
    exporting=true; pdfButton.disabled=htmlButton.disabled=closeDownload.disabled=true;
    try {
      await loadExportAssets(downloadSlot);
      await (kind==="pdf" ? downloadPDF(downloadSlot) : downloadHTML(downloadSlot));
      progress.textContent="电子书已生成，已交给浏览器下载。";
    } catch (error) { progress.textContent="下载未完成："+error.message+"。请重试。"; }
    finally { exporting=false; pdfButton.disabled=htmlButton.disabled=closeDownload.disabled=false; }
  }
  pdfButton.onclick=()=>runExport("pdf"); htmlButton.onclick=()=>runExport("html");
})();
