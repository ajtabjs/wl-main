// The base element locates assets. Page navigation stays beside the current document.
export const pageUrl=path=>new URL(path,location.href);
export const navigate=path=>location.assign(pageUrl(path));
document.addEventListener('click',event=>{
 const a=event.target.closest('a[href]');if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||a.download||a.target==='_blank')return;
 const href=a.getAttribute('href');
 if(href?.startsWith('#')){event.preventDefault();history.pushState(null,'',new URL(href,location.href));document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView();return;}
 if(!href?.startsWith('./')||!href.split(/[?#]/)[0].endsWith('.html'))return;
 event.preventDefault();event.stopImmediatePropagation();navigate(href);
},true);
