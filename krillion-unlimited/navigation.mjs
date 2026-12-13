// The base element locates assets. Page navigation stays beside the current document.
export const pageUrl=path=>{
 // Embedded srcdoc, data and blob documents have no relative page directory.
 for(const base of [location.href,document.baseURI,import.meta.url]){
  try{return new URL(path,base);}catch{}
 }
 throw new TypeError('No usable URL base for page navigation.');
};
export const navigate=path=>location.assign(pageUrl(path));
document.addEventListener('click',event=>{
 const a=event.target.closest('a[href]');if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||a.download||a.target==='_blank')return;
 const href=a.getAttribute('href');
 if(href?.startsWith('#')){event.preventDefault();try{history.pushState(null,'',pageUrl(href));}catch{}document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView();return;}
 if(!href?.startsWith('./')||!href.split(/[?#]/)[0].endsWith('.html'))return;
 event.preventDefault();event.stopImmediatePropagation();navigate(href);
},true);
