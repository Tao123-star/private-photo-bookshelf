(() => {
  const key = "private-bookshelf:text:v2:" + window.bookshelfConfig.id;
  const editor = document.getElementById("text-editor");
  const footer = editor.querySelector(".editor-footer");
  const status = editor.querySelector(".tools-status");
  const fields = ["title", "subtitle", "kicker", "text", "caption", "sourceLabel"];
  const keyFor = edition => edition.storageKey + (edition.textRevision ? ":" + edition.textRevision : "");
  function button(label) {
    const el = document.createElement("button"); el.type = "button"; el.textContent = label; footer.append(el); return el;
  }
  button("备份全部文字").onclick = () => {
    const data = {version:1, savedAt:new Date().toISOString(), books:Object.values(window.bookshelfIssues).map(({edition}) => ({
      id:edition.storageKey, revision:edition.textRevision || "",
      pages:edition.pages.map(p => {
        const result = {id:p.id};
        for (const f of fields) if (typeof p[f] === "string") result[f] = p[f];
        if (p.source) result.sourceLabel = p.source[0];
        p.photos.forEach((photo,i) => result["photo"+i] = photo[1]);
        return result;
      })
    }))};
    const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:"application/json"}));
    const a = document.createElement("a"); a.href=url; a.download="书架文字备份.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
    status.textContent = "文字备份已下载；照片和视频请随整个书架文件夹保存。";
  };
  const input = document.createElement("input"); input.type="file"; input.accept=".json,application/json"; input.hidden=true; editor.append(input);
  button("恢复文字备份").onclick = () => { input.value=""; input.click(); };
  input.onchange = async () => {
    if (!input.files[0]) return;
    try {
      const data = JSON.parse(await input.files[0].text());
      if (data.version !== 1 || !Array.isArray(data.books)) throw new Error("备份格式不支持");
      const next = JSON.parse(localStorage.getItem(key) || "{}");
      let count=0;
      for (const book of data.books) {
        const issue = Object.values(window.bookshelfIssues).find(i => i.edition.storageKey === book.id);
        if (!issue || !Array.isArray(book.pages)) continue;
        const patches = Object.create(null);
        for (const page of book.pages) {
          const original = issue.edition.pages.find(p => p.id === page.id);
          if (!original) continue;
          const patch = Object.create(null);
          for (const field of [...fields,...original.photos.map((_,i) => "photo"+i)]) {
            if (typeof page[field] === "string") patch[field] = page[field];
          }
          patches[page.id]=patch; count++;
        }
        const bookKey = keyFor(issue.edition);
        next[bookKey] = {...next[bookKey],...patches};
      }
      if (!count) throw new Error("备份中没有与当前册号和页面对应的文字");
      localStorage.setItem(key,JSON.stringify(next));
      location.reload();
    } catch (error) { status.textContent="恢复未完成："+error.message; }
  };
})();
