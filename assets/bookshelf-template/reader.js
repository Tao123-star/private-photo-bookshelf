(() => {
  const $ = id => document.getElementById(id);
  let issue = null;
  let edition = null;
  let shelfSlot = 0;
  const stage = $("turntable"), pages = $("current-pages");
  const mobile = matchMedia("(max-width:760px)");
  const motion = matchMedia("(prefers-reduced-motion:reduce)");
  const shelf = $("shelf"), book = $("book");
  const photo = $("photo-dialog"), toc = $("contents"), player = $("video-dialog");
  const film = $("film");
  let page = 1, busy = false, moving = false, shelfScroll = 0;
  let pointerStart, lastSwipe=0;

  function node(tag, value, className) {
    const item = document.createElement(tag);
    if (value) item.textContent = value;
    if (className) item.className = className;
    return item;
  }
  function spreadAt(n) {
    if (mobile.matches || n===1 || n===edition.pages.length) return [n];
    const start = n - n%2;
    return [start,start+1].filter(number => number <= edition.pages.length);
  }
  function slide(n) {
    const data = edition.pages[n-1];
    if (data.type === "positioned" && window.makePositionedPage) return window.makePositionedPage(data,n);
    const sheet = node("section", "", "sheet type-"+data.type+" tone-"+(data.tone||"paper"));
    sheet.dataset.page = n;
    sheet.setAttribute("aria-label", "第 "+n+" 页");
    data.photos.forEach(([id, alt], i) => {
      const frame = node("button", "", "frame");
      frame.type="button";
      frame.setAttribute("aria-label",data.type==="cover"?"翻开"+edition.title+"特辑":"放大照片："+alt);
      if (data.type.startsWith("cliff-") && i===0){
        frame.classList.add("split", data.type==="cliff-left"?"left":"right");
      }
      if (data.type==="family" && i===0) frame.classList.add("contain");
      if (data.type==="cover"){
        sheet.classList.add("cover-sheet");
        if([...data.title].length>3)sheet.classList.add("cover-long");
      }
      const img = node("img");
      img.src=edition.photos(id);
      img.alt=alt;
      if(data.crop)img.style.objectPosition=data.crop;
      frame.append(img);
      frame.addEventListener("click", () => {
        if(data.type==="cover"){ step(1); return; }
        $("large-photo").src=img.src;
        $("large-photo").alt=alt;
        $("photo-title").textContent=alt;
        photo.showModal();
      });
      sheet.append(frame);
    });
    if (data.kicker) sheet.append(node("p",data.kicker,"meta"));
    if (data.title) sheet.append(node("h2",data.title));
    if (data.subtitle) sheet.append(node("p",data.subtitle,"subtitle"));
    if (data.type==="cover") {
      const issue = node("p",data.text,"issue-line");
      issue.append(node("span",data.caption));
      sheet.append(issue);
    } else {
      if (data.text) sheet.append(node("p",data.text,"intro-text"));
      if (data.caption) sheet.append(node("p",data.caption,"caption"));
    }
    if (data.source) {
      const credit = node("a",data.source[0],"credit");
      credit.href=data.source[1];credit.target="_blank";credit.rel="noopener noreferrer";
      sheet.append(credit);
    }
    if (data.video && issue.video) {
      const play = node("button","▶ 看"+edition.title+" Vlog","play-link");
      play.type="button";
      play.onclick=()=>{
        player.showModal();
        film.load();
        if (data.videoStart) film.addEventListener("loadedmetadata", () => { film.currentTime=data.videoStart; }, {once:true});
        film.play().catch(()=>{});
      };
      sheet.append(play);
    }
    if (n>1 && n<edition.pages.length) {
      sheet.append(node("span",String(n).padStart(2,"0"),data.type==="image"?"folio light":"folio"));
    }
    return sheet;
  }
  function render(n) {
    const group=spreadAt(n);
    pages.replaceChildren(...group.map(slide));
    pages.classList.toggle("single",group.length===1);
    $("page-count").textContent=group.join("–")+" / "+edition.pages.length;
    $("previous").disabled=group[0]===1;
    $("next").disabled=group.at(-1)===edition.pages.length;
  }
  function turn(n) {
    n=Math.max(1,Math.min(edition.pages.length,n));
    if (busy || moving || spreadAt(n).includes(page)) return;
    const forward=n>page;
    const before=[...pages.children];
    page=n;
    render(page);
    if(motion.matches)return;
    const after=[...pages.children];
    const leaf=node("div","","turn"+(forward?"":" prev"));
    leaf.inert=true;
    leaf.setAttribute("aria-hidden","true");
    const lone=before.length===1||after.length===1;
    if (lone) leaf.classList.add("center");
    const front=node("div","","turn-side");
    const back=node("div","","turn-back turn-side");
    front.append((forward?before.at(-1):before[0]).cloneNode(true));
    back.append((forward?after[0]:after.at(-1)).cloneNode(true));
    leaf.append(front,back);
    stage.append(leaf);
    moving=true;
    const to=forward ? -180 : 180;
    const anim=leaf.animate(
      [{transform:"rotateY(0deg)",opacity:1},{transform:"rotateY("+to+"deg)",opacity:lone?0:1}],
      {duration:lone?380:475,easing:"cubic-bezier(.25,.67,.32,1)",fill:"forwards"}
    );
    anim.finished.catch(()=>{}).finally(()=>{leaf.remove();moving=false;});
  }
  function step(direction) {
    const group=spreadAt(page);
    turn(direction>0?group.at(-1)+1:group[0]-1);
  }
  function fly(from,to,reverse) {
    if(motion.matches||!from?.width||!to?.width)return Promise.resolve();
    const clone=node("div","","flight");
    const picture=node("img");picture.src=edition.photos(edition.pages[0].photos[0][0]);picture.alt="";
    clone.append(picture);
    document.body.append(clone);
    const keyframe = r => ({left:r.x+"px",top:r.y+"px",width:r.width+"px",height:r.height+"px"});
    const anim=clone.animate([
      {...keyframe(from),transform:"perspective(1150px) rotateY(0deg)",opacity:1},
      {transform:"perspective(1150px) rotateY("+(reverse?12:-12)+"deg)",opacity:1,offset:.55},
      {...keyframe(to),transform:"perspective(1150px) rotateY(0deg)",opacity:0}
    ],{duration:640,easing:"cubic-bezier(.22,.66,.27,1)",fill:"both"});
    return anim.finished.catch(()=>{}).finally(()=>clone.remove());
  }
  $("open-book").onclick=async()=>{
    if(busy||!book.hidden)return;
    busy=true;
    shelfSlot=Number($("open-book").dataset.slot);
    issue=window.bookshelfIssues[shelfSlot];
    if (!issue) { busy=false; return; }
    edition=issue.edition;
    $("reader-title").textContent=edition.title+" · "+issue.year;
    $("video-title").textContent=issue.videoLabel||edition.title+" Vlog";
    film.pause();
    if(issue.video) film.setAttribute("src",issue.video);
    else film.removeAttribute("src");
    renderContents();
    await window.shelf3d?.beginReading(shelfSlot);
    shelfScroll=scrollY;
    page=Math.min(2,edition.pages.length);
    render(page);
    shelf.hidden=true;
    book.hidden=false;
    document.body.classList.add("reading");
    scrollTo(0,0);
    if(!motion.matches){
      stage.animate([{opacity:.30,transform:"scale(.975)"},{opacity:1,transform:"scale(1)"}],
        {duration:290,easing:"ease-out"});
    }
    stage.focus({preventScroll:true});
    busy=false;
  };
  $("basic-pick").onclick=()=>{ if (!$("open-book").hidden) $("open-book").click(); };
  $("back").onclick=async()=>{
    if(busy||book.hidden)return;
    busy=true;
    const from=pages.firstElementChild.getBoundingClientRect();
    book.hidden=true;
    shelf.hidden=false;
    document.body.classList.remove("reading");
    scrollTo(0,shelfScroll);
    await fly(from,window.shelf3d?.bookFrame(shelfSlot)||$("open-book").getBoundingClientRect(),true);
    $("open-book").focus({preventScroll:true});
    busy=false;
  };
  $("previous").onclick=()=>step(-1);
  $("next").onclick=()=>step(1);
  $("toc-open").onclick=()=>toc.showModal();
  document.querySelectorAll("[data-close]").forEach(button=>{
    button.onclick=()=>$(button.dataset.close).close();
  });
  player.addEventListener("close",()=>film.pause());
  function renderContents() {
    const entries=$("toc-list");
    entries.replaceChildren();
    for (const [number,label] of edition.contents) {
      const entry=node("button");
      entry.type="button";
      entry.append(node("span",String(number).padStart(2,"0")),document.createTextNode(label));
      entry.onclick=()=>{toc.close();turn(number);};
      $("toc-list").append(entry);
    }
  }
  document.addEventListener("keydown",event=>{
    if(book.hidden||document.querySelector("dialog[open]")||event.target.closest("input,textarea,select,[contenteditable]" )||event.altKey||event.metaKey||event.ctrlKey)return;
    if (event.key==="ArrowRight"||event.key==="ArrowLeft"){
      event.preventDefault();
      step(event.key==="ArrowRight"?1:-1);
    }
  });
  stage.addEventListener("pointerdown",event=>{
    if (event.pointerType==="touch")pointerStart={id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  stage.addEventListener("pointerup",event=>{
    if(pointerStart?.id!==event.pointerId)return;
    const dx=event.clientX-pointerStart.x,dy=event.clientY-pointerStart.y;
    pointerStart=null;
    if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.3){
      lastSwipe=Date.now();
      step(dx<0?1:-1);
    }
  });
  stage.addEventListener("click",event=>{
    if(Date.now()-lastSwipe<330){
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },true);
  stage.addEventListener("pointercancel",()=>{pointerStart=null;});
  mobile.addEventListener("change",()=>{if(!book.hidden)render(page);});

  window.bookshelfReader = {
    get slot() { return shelfSlot; },
    get page() { return page; },
    showPage(n) { page=n; render(page); renderContents(); },
    makePage(slot,n) {
      const previousIssue=issue, previousEdition=edition;
      try { issue=window.bookshelfIssues[slot]; edition=issue.edition; return slide(n); }
      finally { issue=previousIssue; edition=previousEdition; }
    }
  };
})();

// Direct links may open a particular volume while keeping the shelf reusable.
window.addEventListener("load", () => {
 const requested=Number(new URLSearchParams(location.search).get("issue"));
 if(window.bookshelfIssues[requested]) {
  const open=document.getElementById("open-book");
  open.dataset.slot=String(requested);
  open.click();
 }
});
